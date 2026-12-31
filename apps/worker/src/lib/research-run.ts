/**
 * Running one research pass, and writing what it found into the catalog.
 *
 * ## ⚠️ The rule this file used to enforce has been deliberately retired
 *
 * It read: *the run proposes, the person disposes.* Every finding waited in
 * `research_finding` until somebody read it and pressed Use. That was the right
 * default and it is documented at length in `isbn-ladder.md` §4.4 — a wrong
 * answer scored 1.00 on title and 1.00 on author, twice, and only a human
 * reading the publisher caught it.
 *
 * **It was retired because the gate was not being used.** The owner pressed Use
 * on everything, without reading, every time — so the queue was not buying
 * scrutiny, it was buying taps. A gate nobody looks through is not a safeguard;
 * it is a cost with a safeguard's reputation, and it was keeping four fields
 * blank across a hundred-odd books rather than keeping them right.
 *
 * The trade made in its place, in the owner's words: *"I'd rather come across a
 * book with a wrong desc and fix it then, than confirm each possible item."*
 * That bargain only holds if **both** halves are real, so both are built here:
 *
 * | Given up | Given back |
 * |---|---|
 * | Reading each value before it lands | `decided_how = 'auto'` on every row, so an audit can always separate a machine's guess from a person's assertion (migration 0013) |
 * | The chance to reject one proposal | `listAutoApplied` + `revertFinding` — see a batch afterwards and throw it away wholesale |
 * | | Fields editable in place on the book page, so "fix it then" is two taps |
 *
 * ⚠️ **Do not add a confidence threshold to this.** The temptation is obvious
 * and the codebase already argues against it in three places: `ResearchFinding.confidence`
 * is permanently null on purpose, the queue page shows a source instead of a
 * score, and `scanjobs.ts` carries a weak match rather than hiding it. Auto-apply
 * is the owner's explicit call; silently dropping the findings a number disliked
 * would be a *different* feature, unrequested, and unauditable. Everything gets
 * applied, and everything that could not be is reported by name.
 *
 * ## Where the work runs, and the mistake worth not repeating
 *
 * The route awaits the lookup *and* hands the same promise to
 * `executionCtx.waitUntil`. Both, deliberately:
 *
 * - **Awaiting** keeps the invocation open, so the ~30s `waitUntil` budget never
 *   starts and a 70-second lookup is fine. The sibling project put this work in
 *   `waitUntil` alone and roughly half its runs were cancelled silently — no
 *   exception, nothing in the catch, the row stuck at `running` for eleven
 *   hours. Production said so plainly in `wrangler tail`:
 *   *"waitUntil() tasks did not complete within the allowed time."*
 * - **Registering** means that if the caller vanishes mid-lookup, the work still
 *   gets that budget to write down what it found instead of being dropped.
 *
 * Three layers then guarantee a run cannot go quiet, each catching what the one
 * before it cannot:
 *
 * | Guard | Catches |
 * |---|---|
 * | `RESEARCH_TIMEOUT_MS` aborts the call | a lookup that runs away — it throws, so it is recorded |
 * | the `catch` below | anything thrown, from anywhere |
 * | `closeStaleRuns` on read | the invocation being killed outright, when none of our code runs |
 *
 * ## Subrequest arithmetic
 *
 * A Worker gets 50 subrequests per invocation and every D1 call counts beside
 * every fetch. One run costs: read the work (1) + read its verdicts (1) + create
 * the run (1) + the Claude call (1–2; search and fetch happen on Anthropic's
 * side) + save findings (1 batch) + finish the run (1) ≈ **7**. Comfortably
 * inside the ceiling with one book per invocation.
 *
 * ⚠️ **A "research these ten" route must not share an invocation.** Ten of these
 * is ~70, past the cap, and exceeding it *terminates* the invocation rather than
 * throwing — a silent failure. The queue page drives the list one book at a time
 * from the browser for exactly that reason, and that page is the bulk mechanism.
 *
 * Auto-apply adds to that arithmetic and it was checked rather than assumed:
 * listing the pending findings (1) plus, per field, `getWork` + `updateWork`'s
 * own read + the UPDATE + `markFinding` (4). Four fields is the most that can
 * ever be asked, so the worst case is 1 + 16 = 17 on top of ~7, or **~24 of 50**.
 * Still one book per invocation, and the headroom is now half what it was — a
 * fifth `DETAIL_FIELDS` entry costs 4 more and is fine; a loop over books is not.
 *
 * ⚠️ **The free ladder spends out of the same 50** (added 2026-08-23). Worst
 * case it is ~12: two D1 reads to decide what to ask, one per rung that runs,
 * up to four Open Library / Google Books fetches, and a read plus an update to
 * write. That takes the ceiling case to **~36 of 50** — still one book per
 * invocation, and the reason every rung in `free-details.ts` is lazy rather
 * than eager. ⚠️ The ordinary case is far smaller, because a rung is not asked
 * about a field that is already answered; but the ordinary case is not what
 * blows a subrequest budget.
 */

import {
  DETAIL_FIELDS,
  DONOR_FUZZY_SOURCE_TIER,
  detailAsks,
  detailGaps,
  isBlankDetail,
  RAW_CAUSE,
  classifyLookupFailure,
  verdictFor,
  type DecisionMode,
  type DetailField,
  type FindingValue,
  type GapSubject,
} from '@lc/core';
import {
  activeRun,
  closeStaleRuns,
  createRun,
  deleteAutoVerdict,
  finishRun,
  getWork,
  listAliasesForWork,
  listFindings,
  listGapVerdicts,
  markFinding,
  saveFindings,
  selectTitleAliases,
  setGapVerdict,
  updateWork,
  type ResearchFinding,
  type ResearchRun,
  type SaveFindingInput,
} from '@lc/db';
import {
  RESEARCH_EFFORT,
  RESEARCH_MODEL,
  ResearchError,
  estimateCents,
  researchDetails,
} from '@lc/research';
import type { Env } from '../env.js';
import { describeError } from './describe-error.js';
// ⚠️ Moved out of this file 2026-08-23 rather than copied: `free-details.ts`
// needs the same rule, and it cannot import from here (this file imports IT).
// See the header of `detail-values.ts`.
import { printedFormIn } from './detail-values.js';
import { freeDetailsFor, type FreeDetailsOutcome } from './free-details.js';

/**
 * The run as the browser sees it: outcome and money, no plumbing.
 *
 * `estimatedCents` is computed here rather than in the page. What a model costs
 * is not something a browser should hold an opinion about, and the queue's
 * running total has to mean the same thing after a reload — when the numbers
 * come from the table rather than from the response that produced them.
 */
export interface RunView {
  id: number;
  workId: number;
  status: ResearchRun['status'];
  errorMessage: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCents: number;
  /** The fields it was sent to find. */
  asked: string[];
  /** How many proposals it came back with. */
  proposed: number;
  /** How many of them were written into the catalog. Not the same number. */
  applied: number;
  detail: string | null;
  /**
   * Which rung answered each field, e.g. `{ series: 'audiobook', description:
   * 'openlibrary' }`.
   *
   * ⚠️ Empty for every run recorded before 2026-08-23, and that is the honest
   * reading — those runs did not write down where their values came from. It
   * must never be defaulted to `llm`: "we did not record it" and "the model
   * said it" are different claims, and the whole point of this field is that
   * the queue can now tell a free answer from a bought one.
   */
  sources: Record<string, string>;
  /**
   * What the FREE ladder did, before any money was spent.
   *
   * ⚠️ **`null` means nobody wrote it down, and it must render as that** — the
   * same rule `sources` follows and for the same reason. Every run before
   * 2026-09-02 is in that state; showing it as "the free rungs found nothing"
   * would invent a measurement. See `ResearchRun['result'].free` in `@lc/db`
   * for the shape and the incident (padhard run 738) that added it.
   */
  free: FreeLadderRecord | null;
  model: string | null;
  effort: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

/**
 * The free ladder's own account of itself, as it is stored and as the queue
 * reads it back.
 *
 * ⚠️ **Every array is optional and every reader must treat an absent one as
 * "not recorded", never as "empty".** This is JSON off disk written by a
 * possibly older Worker; a `free` object from a run made before `rungs` existed
 * would otherwise read as a run that asked nothing at all.
 */
export interface FreeLadderRecord {
  rungs?: string[];
  skipped?: string[];
  applied?: string[];
  stillOpen?: string[];
}

/**
 * Fold the ladder's outcome into the shape the run record stores.
 *
 * ⚠️ **Written on every finished run, including the ones where the ladder said
 * nothing.** A run whose four arrays are all empty is a real and informative
 * answer — *the ladder ran and had nothing to report* — and it is exactly the
 * shape that must not be confused with a run that predates this record
 * entirely. The two look identical if this returns `undefined` when it is
 * empty, so it never does; `rungs: []` is a measurement.
 *
 * `sources` is deliberately NOT duplicated in here. It is already a top-level
 * key of the same object and one fact gets one home.
 */
function freeLadderRecord(free: FreeDetailsOutcome): FreeLadderRecord {
  return {
    rungs: [...free.askedRungs],
    skipped: [...free.skipped],
    applied: [...free.applied],
    stillOpen: [...free.stillOpen],
  };
}

export function toRunView(run: ResearchRun): RunView {
  return {
    id: run.id,
    workId: run.workId,
    status: run.status,
    errorMessage: run.errorMessage,
    inputTokens: run.inputTokens,
    outputTokens: run.outputTokens,
    estimatedCents: estimateCents(run.inputTokens ?? 0, run.outputTokens ?? 0),
    asked: run.unfilled,
    proposed: run.result?.proposed ?? 0,
    applied: run.result?.applied ?? 0,
    detail: run.result?.detail ?? null,
    sources: run.result?.sources ?? {},
    // ⚠️ `?? null`, never `?? {}`. An empty object would be a run that recorded
    // a ladder which reported nothing; `null` is a run that recorded no ladder.
    free: run.result?.free ?? null,
    model: run.model,
    effort: run.effort,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
  };
}

/**
 * The sentence a finished run shows for itself.
 *
 * ⚠️ Says what was **written**, not what was proposed. Under the old flow
 * "Proposed 3 answers" was the whole story, because the next step was a person
 * reading them. Now the next step is nothing, so a run that says "proposed 3"
 * and silently wrote 1 would be actively misleading — and the two really do
 * differ, whenever a column filled in while the lookup was out.
 *
 * Skips are named rather than counted, per the no-silent-drops rule at the head
 * of this file.
 */
/**
 * The sentence a run shows when the FREE rungs answered everything.
 *
 * ⚠️ It has to say that no money was spent, in words. The queue prints a run's
 * `detail` beside a cost, and a run that quietly said "Filled in 2" would read
 * exactly like a paid one that happened to be cheap. The owner's whole ask was
 * that the button stop buying what the estate already holds; a person has to be
 * able to SEE that it stopped.
 */
function describeFreeOnlyRun(free: FreeDetailsOutcome): string {
  const parts: string[] = [];
  if (free.applied.length > 0) parts.push(free.applied.join(' '));
  else parts.push('Nothing needed filling in.');
  parts.push('The free checks answered everything, so no paid lookup was made.');
  return parts.join(' ');
}

/** Join the free rungs' sentences to whatever the paid half had to say. */
function joinSentences(applied: readonly string[], tail: string): string {
  return applied.length > 0 ? `${applied.join(' ')} ${tail}` : tail;
}

/**
 * A sentence naming which alias the paid lookup recognised the book by, or null
 * when it matched on the catalogued title (or did not say). Attribution only —
 * the value is a label the model returned, never written to `work`. This is what
 * makes an alias-sourced answer legible on the run: *"Identified as 'The Ex
 * Hex'."* rather than a silent match on a title the paid rung had already failed
 * on.
 */
export function aliasAttribution(matchedTitle: string | null, primaryTitle: string): string | null {
  const matched = (matchedTitle ?? '').trim();
  if (!matched || matched === primaryTitle.trim()) return null;
  return `Identified as “${matched}”.`;
}

/** Fold an alias attribution in front of whatever else the run had to say. */
export function withAttribution(
  note: string | null | undefined,
  attribution: string | null,
): string | null {
  if (!attribution) return note ?? null;
  return note ? `${attribution} ${note}` : attribution;
}

function describeRun(
  proposed: number,
  report: AutoApplyReport,
  note: string | null | undefined,
): string {
  if (proposed === 0) return note ?? 'Nothing to propose.';

  const parts: string[] = [];
  if (report.applied.length > 0) {
    parts.push(`Filled in ${report.applied.length} of ${proposed}: ${report.applied.join(' ')}`);
  } else {
    parts.push(`Nothing could be filled in from ${proposed} ${proposed === 1 ? 'answer' : 'answers'}.`);
  }
  if (report.skipped.length > 0) parts.push(`Skipped — ${report.skipped.join('; ')}.`);
  if (report.unusable > 0) {
    parts.push(
      `${report.unusable} still needs a decision because the value could not be used.`,
    );
  }
  if (note) parts.push(note);
  return parts.join(' ');
}

/**
 * What a work still owes, and what a lookup should be SENT to fill.
 *
 * ⚠️ **They are not the same list, and conflating them is a bug in both
 * directions.** `missing` is what the queue displays and what completeness
 * means; `asks` is `missing` plus the volume number whenever the series is
 * being bought in the same call, because the search that settles one settles
 * the other and splitting them buys the same page twice. `detailAsks` in
 * `@lc/core` carries the measurement (126 series runs, 11 volume runs, 36 of
 * 36 queue rows) and the reasons.
 *
 * One pair of reads, deliberately: `claimRun` is inside a subrequest budget
 * (see `details-sweep.ts`'s table), so both answers come off the same two.
 */
export async function gapsAndAsksFor(
  db: D1Database,
  workId: number,
): Promise<{ missing: DetailField[]; asks: DetailField[] } | null> {
  const work = await getWork(db, workId);
  if (!work) return null;
  const verdicts = await listGapVerdicts(db, workId);
  const subject: GapSubject = {
    firstPublished: work.firstPublished,
    series: work.series,
    seriesIndexSort: work.seriesIndexSort,
    // ⚠️ Both halves of the volume number, or the gap test is blind to a row
    // that sorts correctly and prints nothing (22 works, 2026-08-13).
    seriesIndexDisplay: work.seriesIndexDisplay,
    description: work.description,
    verdicts: verdicts.map((v) => v.field),
  };
  const missing = detailGaps(subject);
  return { missing, asks: detailAsks(subject, missing) };
}

/**
 * What a work still owes, decided by the one policy that decides it.
 *
 * ⚠️ This is the OWED list — what the queue shows and what "complete"
 * means. Anything about to spend money wants `gapsAndAsksFor().asks` instead.
 */
export async function gapsFor(db: D1Database, workId: number): Promise<DetailField[] | null> {
  return (await gapsAndAsksFor(db, workId))?.missing ?? null;
}

/**
 * Claim this book for a lookup, or report the one already running.
 *
 * The queue page polls, and an unguarded route would let a poll landing
 * mid-lookup start a second paid call for the same book — the same answer bought
 * twice. Anything that has gone quiet is swept to `error` first, so a run still
 * reported active really is one.
 */
export async function claimRun(
  db: D1Database,
  workId: number,
  triggeredBy: number | null,
): Promise<
  | { kind: 'running'; run: ResearchRun }
  | { kind: 'nothing_to_ask' }
  | { kind: 'not_found' }
  | { kind: 'claimed'; run: ResearchRun; fields: DetailField[] }
> {
  await closeStaleRuns(db);

  const existing = await activeRun(db, workId);
  if (existing) return { kind: 'running', run: existing };

  const work = await getWork(db, workId);
  if (!work) return { kind: 'not_found' };

  const gaps = await gapsAndAsksFor(db, workId);
  if (!gaps) return { kind: 'not_found' };
  // ⚠️ `missing` decides whether there is anything worth paying for; `asks`
  // decides what the one call covers. Gating on `asks` would let the companion
  // volume question start a run of its own on a book that owed nothing.
  if (gaps.missing.length === 0) return { kind: 'nothing_to_ask' };
  const fields = gaps.asks;

  // The other names this book answers to, capped and de-duplicated by the SAME
  // function the accounting reads with, so what a run RECORDS asking under and
  // what a later `askedForWork` treats as covered can never disagree.
  const titleAliases = selectTitleAliases(
    work.title,
    (await listAliasesForWork(db, workId))
      .filter((a) => a.kind === 'title')
      .map((a) => a.alias),
  );

  // Stamped before the call, not after: the record is of what the lookup had to
  // work from. A work edited while a run was in flight would otherwise be
  // stamped with the new value and never re-asked about the old one — migration
  // 0001's reasoning for these columns, unchanged. `input_aliases` (migration
  // 0410) joins `input_title` in that guarantee: adding an alias AFTER this run
  // re-opens the fields it could newly answer, precisely because this run did
  // not record asking under it.
  const run = await createRun(db, {
    workId,
    tier: 'details',
    model: RESEARCH_MODEL,
    effort: RESEARCH_EFFORT,
    triggeredBy,
    inputTitle: work.title,
    inputAliases: titleAliases,
    inputYear: work.firstPublished,
    unfilled: fields,
  });
  return { kind: 'claimed', run, fields };
}

/**
 * Do the lookup, write the outcome down, hand back the finished row. Never throws.
 *
 * The same promise is awaited by the route *and* registered with `waitUntil`, so
 * it must survive having no listener: an exception escaping here would leave the
 * run at `running` for ever with no error recorded — the exact shape of failure
 * that makes a stalled queue indistinguishable from a working one. Everything is
 * funnelled into `finishRun`, whose row is the return value, so the caller
 * reports what the database says rather than what it hoped.
 *
 * ⚠️ **"That book could not be identified" is not an error.** It is an answer,
 * and a run that reaches it is `done` with a sentence explaining itself. Filing
 * it as a failure would offer a retry guaranteed to cost the same money and
 * return the same nothing — and for the Kindle-native half of this library
 * (§4.2: 16 of 30 sampled titles have no record anywhere) that is the *expected*
 * outcome, not a malfunction.
 */
export async function runDetailsResearch(
  env: Env,
  runId: number,
  workId: number,
  fields: readonly DetailField[],
  /**
   * Who asked. Recorded as the authority behind every value this run applies —
   * `decided_how` says nobody *read* them, `reviewed_by` says whose request
   * wrote them. See migration 0013 for why both are kept.
   */
  triggeredBy: number | null,
): Promise<ResearchRun | null> {
  try {
    const first = await getWork(env.DB, workId);
    if (!first) {
      return await finishRun(env.DB, runId, {
        status: 'error',
        errorMessage: 'That book was deleted while the lookup was running.',
      });
    }

    /*
     * ⚠️ **THE FREE RUNGS COME FIRST, AND THIS IS THE OWNER'S ASK OF
     * 2026-08-22** — *"make sure when the look up button is hit, it does the
     * free checks first, we have a pipeline use it"*.
     *
     * Before this, `POST /works/:id/run` went straight to the model: the button
     * spent money asking the open web for facts the estate already held. Work
     * 514 (*Elantris*) is the standing example — the household owns two audio
     * editions of it and the lookup never once asked the audiobook catalogue.
     *
     * `lib/free-details.ts` is the ladder. It never throws, so the paid rung
     * behind it always still runs; it writes only into blanks; and it hands
     * back which rung answered which field, which is what makes the run record
     * able to say "this was free" instead of implying everything was bought.
     */
    // The other names this book answers to, read once and handed to both halves
    // of the ladder. Capped and de-duplicated by the same function that stamped
    // the run at claim time, so the free rungs, the paid ask and the accounting
    // all reason about the same identity set. A work with no aliases yields [],
    // and every path below behaves exactly as it did before aliases existed.
    const titleAliases = selectTitleAliases(
      first.title,
      (await listAliasesForWork(env.DB, workId))
        .filter((a) => a.kind === 'title')
        .map((a) => a.alias),
    );

    const free = await freeDetailsFor(env, workId, fields, { titleAliases });
    const stillOpen = free.stillOpen;

    /*
     * ⚠️ **Nothing is bought when nothing is left to buy.** Not an
     * optimisation — it is the feature. A run that closed every field from the
     * audiobook catalogue and Open Library must not then hand the same
     * questions to a paid model, and must SAY so, or the queue's running total
     * quietly attributes free work to the invoice.
     *
     * `inputTokens`/`outputTokens` stay null, so `estimateCents` reports 0 and
     * the spend total is untouched.
     */
    if (stillOpen.length === 0) {
      return await finishRun(env.DB, runId, {
        status: 'done',
        result: {
          proposed: free.applied.length,
          applied: free.applied.length,
          sources: free.sources as Record<string, string>,
          free: freeLadderRecord(free),
          detail: describeFreeOnlyRun(free),
        },
      });
    }

    // Re-read: the ladder may have just written the series, and the model is
    // told what the catalog knows NOW. A prompt built from the pre-ladder row
    // would ask about a series that is already recorded.
    const work = (await getWork(env.DB, workId)) ?? first;

    const { answer, usage } = await researchDetails(env.ANTHROPIC_API_KEY, {
      title: work.title,
      // A provisional (authorless) work sends an empty author line rather than
      // a guess — migration 0120. The model is told less, which is honest;
      // its identification gate answers `identified: false` when the title
      // alone is ambiguous, which is the right outcome for exactly that book.
      authors: work.authors ?? '',
      series: work.series,
      // The alias titles as "Also known as" lines. A book catalogued as "The Ex
      // Hex Duo" can now be found under the bind-up title "The Ex Hex" the alias
      // records — the ask that was previously title-only and failed twice on
      // that very string (docs/TODO.md, 2026-08-23).
      titleAliases,
      // ⚠️ `stillOpen`, not `fields`. Sending a field a free rung has already
      // filled buys an answer `applyFinding` would refuse to write anyway
      // ("Already in the series X") — the same page fetched, the same invoice,
      // for a value the catalog holds. This is the whole point of the ladder.
      fields: stillOpen,
    });

    if (!answer.identified) {
      return await finishRun(env.DB, runId, {
        status: 'done',
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        result: {
          proposed: 0,
          applied: free.applied.length,
          sources: free.sources as Record<string, string>,
          free: freeLadderRecord(free),
          // The free rungs still did their work, and saying only "could not be
          // identified" would hide a series that was just written in.
          detail: joinSentences(
            free.applied,
            answer.note ??
              'The book could not be identified confidently, so nothing more was proposed.',
          ),
        },
      });
    }

    // Only what was asked for. A model that volunteers a field the queue did not
    // ask about is a model proposing a value for something already recorded, and
    // a catalog that quietly rewrites your entries is one you stop trusting.
    //
    // ⚠️ `stillOpen`, matching what was actually sent — gating on `fields` would
    // re-admit a proposal about a field a free rung has already answered.
    const asked = new Set<string>(stillOpen);
    const proposals: SaveFindingInput[] = [];
    for (const raw of answer.findings) {
      if (!asked.has(raw.field)) continue;
      // A "found" with nothing in it is not a finding — it is the model failing
      // to pick an outcome. Treated as unknown rather than saved as a value of
      // null, which would apply as a blank overwrite.
      const kind = raw.kind === 'found' && (raw.value ?? '').trim() === '' ? 'unknown' : raw.kind;
      const value: FindingValue = {
        kind,
        value: kind === 'found' ? raw.value : null,
        basis: raw.basis,
      };
      proposals.push({
        field: raw.field,
        value,
        sourceTier: raw.sourceTier,
        sourceUrl: raw.sourceUrl,
      });
    }

    const saved = await saveFindings(env.DB, runId, workId, proposals);

    // ⚠️ Applied here, inside the run, rather than left for the browser to do.
    // A page that fetched findings and PATCHed each one would be the old gate
    // with the confirmation removed — the same round trips, the same chance to
    // be interrupted halfway, and a book left half-filled if the tab closes.
    // Doing it here means a run either lands or does not.
    const report = await autoApplyFindings(env.DB, workId, triggeredBy);

    // ⚠️ Free first, paid second, and never the other way round. A field a free
    // rung closed cannot also have been bought — it was not on the ask list —
    // so the merge cannot lose an attribution; writing `sources` in this order
    // just makes that impossible to get wrong by accident later.
    const sources: Record<string, string> = { ...free.sources };
    for (const field of report.appliedFields) sources[field] = 'llm';

    return await finishRun(env.DB, runId, {
      status: 'done',
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      result: {
        proposed: saved,
        applied: report.applied.length + free.applied.length,
        sources,
        // ⚠️ **The case the whole record exists for.** This is the branch that
        // spent money, and it is the branch that could not say why: run 738's
        // `result_json` named `sources: llm` and nothing else, so the owner's
        // *"why wasn't padhard resolved by the free lookup?"* had to be
        // answered by reading code. `free.stillOpen` IS the list the paid rung
        // was asked for, and `free.skipped` is the reason each free rung did
        // not close it.
        free: freeLadderRecord(free),
        detail: joinSentences(
          free.applied,
          describeRun(
            saved,
            report,
            withAttribution(answer.note, aliasAttribution(answer.matchedTitle, work.title)),
          ),
        ),
      },
    });
  } catch (err) {
    // ⚠️ `describeError`, not `String(err)`: `errorMessage` is persisted on the
    // run row and shown on the findings screen, and the research client throws
    // SDK objects — `String({...})` would store `[object Object]` for ever.
    //
    // ⚠️ And since 2026-08-17 it also *classifies*: an SDK error's own
    // `.message` is `"400 {json}"`, which is how a spend cap ended up printed
    // on padhard's Missing screen, request id and all. What gets stored is now
    // the worded form — see `@lc/core`'s `classifyLookupFailure`.
    //
    // ⚠️ Our own sentence is stored as it is. Anything else is a raw cause: it is
    // kept, marked, and the page shows a plain line for it (`wordLookupError`).
    const message =
      err instanceof ResearchError
        ? err.message
        : classifyLookupFailure(err)
          ? describeError(err)
          : `${RAW_CAUSE}${describeError(err)}`;
    // The raw shape is still worth having; it goes HERE, to `wrangler tail`,
    // where an operator debugging the run can read it and a person cannot.
    console.error('research run', runId, 'failed:', err);
    return await finishRun(env.DB, runId, { status: 'error', errorMessage: message }).catch(
      // The database is the only place left to report to. If that is gone too
      // there is nothing useful left to do.
      () => null,
    );
  }
}

// ---------------------------------------------------------------------------
// Applying an accepted finding
// ---------------------------------------------------------------------------

export interface ApplyOutcome {
  /** What actually changed, in words a person can check. */
  applied: string | null;
  /** Why nothing changed, when nothing did. */
  skipped: string | null;
  /**
   * Which of three quite different non-events a skip was.
   *
   * ⚠️ The distinction drives what happens to the finding afterwards, and
   * getting it wrong is how a queue either nags forever or goes quiet about a
   * real gap:
   *
   * - `already` — the column was filled while the run was out. Nothing to
   *   decide, so the finding is closed. Leaving it open would show "1 to
   *   decide" against a question that already has an answer.
   * - `unusable` — the model returned something that is not a year, not a
   *   number, not text. The gap is still a gap, so the finding stays **pending**
   *   and gets reported. This is the one case auto-apply cannot swallow.
   * - `gone` — the book was deleted mid-run.
   */
  reason: 'applied' | 'already' | 'unusable' | 'gone';
}

/**
 * A four-digit year, or null.
 *
 * ⚠️ Parsed rather than trusted. `Number('2016 (reissue)')` is NaN, but
 * `parseInt` of it is 2016 — so `Number` it is, and a bare year it must be. The
 * bounds are not decoration: `first_published` is an INTEGER column with no
 * CHECK, so a stray 20161 would store cleanly and sort every list wrong.
 */
function asYear(raw: string | number | null | undefined): number | null {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  return Number.isInteger(n) && n >= 1000 && n <= 2200 ? n : null;
}

/** A volume position: 1, 2.5, 07. */
function asIndex(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const bare = Number(text);
  if (Number.isFinite(bare)) return bare;
  // ⚠️ A PRINTED designation carries its own number, and before 2026-08-19 this
  // function threw it away: `Number("Volume 07")` is NaN, so a model that
  // answered in the form a book actually prints was told its answer was "not a
  // usable volume number" and the finding sat pending for a person. Now the
  // number is read out of it and `printedFormIn` keeps the string itself.
  //
  // First run of digits only, and deliberately not a cleverer parse: "Volume
  // 07" is 7 and "Book 2.5" is 2.5, while something with no number at all
  // ("Prequel") still returns null — where a book files when it prints no
  // number is a judgement, and a person should make it.
  const found = /\d+(?:\.\d+)?/.exec(text);
  if (!found) return null;
  const n = Number(found[0]);
  return Number.isFinite(n) ? n : null;
}

/**
 * Write one accepted finding into the catalog.
 *
 * ⚠️ Three rules, and each refuses for a different reason.
 *
 * 1. **Gaps only.** If the column filled in since the run — by hand, by a
 *    backfill, by an earlier accepted finding — the accept becomes a no-op that
 *    says so. A value somebody typed is better evidence than one a model found.
 * 2. **`none` and `unknown` become verdicts, not values.** They are answers
 *    about the absence, and they belong in `gap_verdict` where the queue can see
 *    them. Writing them into the column would be indistinguishable from never
 *    having asked.
 * 3. **Nothing here can reach `title` or `authors`.** `updateWork` re-derives
 *    `work_key` from those two, and `work_key` is the join to 860 audiobook
 *    reviews. The patch object below names four columns and cannot name a fifth.
 */
export async function applyFinding(
  db: D1Database,
  finding: ResearchFinding,
  userId: number | null,
  /**
   * Whether a person read this value first. Passed through to `gap_verdict` so
   * a silenced question carries the same provenance the finding does — see
   * migration 0013. Not defaulted: every caller must state which it is.
   */
  decidedHow: DecisionMode,
): Promise<ApplyOutcome> {
  const field = finding.field as DetailField;
  const verdict = verdictFor(finding.value.kind);

  if (verdict) {
    // The source is required by the table, so it is assembled from whatever the
    // run actually gave us rather than defaulted to a placeholder.
    const source =
      finding.sourceUrl ??
      finding.value.basis ??
      `research run #${finding.runId} (${new Date(finding.createdAt).toISOString().slice(0, 10)})`;
    await setGapVerdict(db, {
      workId: finding.workId,
      field,
      verdict,
      source,
      note: finding.value.basis,
      runId: finding.runId,
      decidedBy: userId,
      decidedHow,
    });
    return {
      applied:
        verdict === 'none'
          ? `Recorded: this book has no ${field}. It will not be asked again.`
          : `Recorded: nobody knows this book's ${field}. It will not be asked again.`,
      skipped: null,
      reason: 'applied',
    };
  }

  const work = await getWork(db, finding.workId);
  if (!work) return { applied: null, skipped: 'That book no longer exists.', reason: 'gone' };

  const blank = (v: string | number | null) =>
    v == null || (typeof v === 'string' && v.trim() === '');

  switch (field) {
    case 'firstPublished': {
      if (!blank(work.firstPublished)) {
        return {
          applied: null,
          skipped: `Already recorded as ${work.firstPublished}.`,
          reason: 'already',
        };
      }
      const year = asYear(finding.value.value);
      if (year == null) {
        return { applied: null, skipped: 'That is not a usable year.', reason: 'unusable' };
      }
      await updateWork(db, work.id, { firstPublished: year });
      return { applied: `First published set to ${year}.`, skipped: null, reason: 'applied' };
    }

    case 'series': {
      if (!blank(work.series)) {
        return {
          applied: null,
          skipped: `Already in the series ${work.series}.`,
          reason: 'already',
        };
      }
      const name = String(finding.value.value ?? '').trim();
      if (!name) return { applied: null, skipped: 'No series name to write.', reason: 'unusable' };
      await updateWork(db, work.id, { series: name });
      return { applied: `Series set to ${name}.`, skipped: null, reason: 'applied' };
    }

    case 'seriesIndex': {
      if (work.seriesIndexSort != null) {
        // The sort is recorded, so the question is answered and the row is
        // COMPLETE — the printed form is optional data (owner rule 2026-08-19,
        // `docs/info/volume-numbers.md`), so there is nothing left to fill.
        return {
          applied: null,
          skipped: `Already volume ${work.seriesIndexSort}.`,
          reason: 'already',
        };
      }
      if (blank(work.series)) {
        // ⚠️ Not 'unusable'. The volume number may be perfectly good; it has
        // nowhere to hang until a series exists. `autoApplyFindings` orders
        // `series` ahead of this one so the ordinary case never lands here.
        return {
          applied: null,
          skipped: 'This book has no series to be a volume of.',
          reason: 'already',
        };
      }
      const index = asIndex(finding.value.value);
      if (index == null) {
        return {
          applied: null,
          skipped: 'That is not a usable volume number.',
          reason: 'unusable',
        };
      }
      // ⚠️ The SORT is what closes the gap (owner rule 2026-08-19 — the
      // printed form is optional data, `docs/info/volume-numbers.md`). The
      // display is written in exactly one case: the finding **quoted a printed
      // designation verbatim** rather than returning a bare number — "Volume
      // 07", "Prequel", "Book Two". Then it is a fact somebody found, not a
      // string this catalog made up, and it is worth keeping for the few
      // printings that really carry one.
      //
      // ⚠️ Never derived. `Book 3` beside `sort = 3` states that a physical
      // printing says "Book 3", which nothing checked — and the whole point of
      // the owner's rule is that most of this catalog has no such designation
      // at all. It also only ever writes into a BLANK, which keeps
      // `revertFinding`'s "the value before an auto-apply was always empty"
      // invariant true of the second column too.
      const quoted = printedFormIn(finding.value.value);
      const writePrinted = quoted != null && isBlankDetail(work.seriesIndexDisplay);
      await updateWork(db, work.id, {
        seriesIndexSort: index,
        ...(writePrinted ? { seriesIndexDisplay: quoted } : {}),
      });
      return {
        applied: writePrinted
          ? `Volume number set to ${index}, printed as "${quoted}" — the form the source quoted.`
          : `Volume number set to ${index}.`,
        skipped: null,
        reason: 'applied',
      };
    }

    case 'description': {
      if (!blank(work.description)) {
        return {
          applied: null,
          skipped: 'A description is already recorded.',
          reason: 'already',
        };
      }
      const text = String(finding.value.value ?? '').trim();
      if (!text) {
        return { applied: null, skipped: 'No description to write.', reason: 'unusable' };
      }
      await updateWork(db, work.id, { description: text });
      return { applied: 'Description saved.', skipped: null, reason: 'applied' };
    }
  }
}

// ---------------------------------------------------------------------------
// Applying everything a run found, without asking
// ---------------------------------------------------------------------------

export interface AutoApplyReport {
  /** One sentence per value written, ready to show. */
  applied: string[];
  /**
   * The same events as `applied`, as FIELD NAMES.
   *
   * ⚠️ Added 2026-08-23 for per-field source attribution, and kept beside the
   * sentences rather than parsed back out of them. `applied` is prose written
   * for a person — *"Volume number set to 3, printed as \"Book 3\""* — and a
   * regex over it would be a second, silent parser of this file's own output,
   * breaking the day somebody improves a sentence.
   *
   * A `none`/`unknown` finding that became a verdict counts here too: the
   * question was answered by the model, and that is what the attribution
   * records.
   */
  appliedFields: DetailField[];
  /**
   * ⚠️ Reported by name, never swallowed. Constraint of the design: auto-apply
   * may not quietly discard a finding. Anything here either needed no action or
   * could not be written, and the second kind is still pending.
   */
  skipped: string[];
  /** Findings left `pending` because their value was not usable. */
  unusable: number;
  /**
   * Findings left `pending` because a person has to confirm the MATCH — a
   * donor row an AI judge could not confidently call the same work. See
   * `heldForPerson`.
   */
  held: number;
}

/** What a caller is allowed to apply unattended. Default-deny; see `heldForPerson`. */
export interface AutoApplyOptions {
  /**
   * The run id whose judged-donor findings (`DONOR_FUZZY_SOURCE_TIER`,
   * migration 0321) this caller is holding a confident verdict for.
   *
   * ⚠️ A run id rather than a boolean, and the difference is a real hole
   * closed. `autoApplyFindings` applies **everything pending for the work**,
   * so a blanket "judged donor is fine" flag would also sweep up an *earlier*
   * tick's unconfident proposal about a completely different donor row — the
   * one thing this whole mechanism exists to prevent. Scoped to one run, the
   * confident verdict authorises only the values it was actually about.
   */
  applyJudgedDonorFromRun?: number;
}

/**
 * Whether this finding must wait for a person however many runs sweep the work.
 *
 * ⚠️ **This is not the confidence threshold the head of this file forbids, and
 * the difference is what it is a threshold *on*.** That rule refuses to drop a
 * *value* because a score disliked it — everything the model finds still gets
 * applied, and everything unapplied is reported by name. This asks a prior
 * question: **is this even the same book?** The donor route already refuses to
 * guess at that (two works sharing a folded title match nobody); the judged
 * rung is allowed to answer it, and when it answers with anything short of a
 * confident yes, the proposal is a person's to accept. Nothing is discarded —
 * the finding stays `pending`, visible on the queue, and `PATCH /findings/:id`
 * is how it lands.
 *
 * Default-deny on purpose. `autoApplyFindings` applies **everything pending for
 * the work**, not just the run that called it (a deliberate rule, see below),
 * so without this gate an unconfirmed judged match would be swept up by the
 * next ordinary research run an hour later — auto-applied by a code path that
 * never saw the verdict. Pure and exported so that guarantee is pinned by a
 * test rather than by a comment.
 */
export function heldForPerson(
  sourceTier: string,
  runId: number,
  options: AutoApplyOptions | undefined,
): boolean {
  if (sourceTier !== DONOR_FUZZY_SOURCE_TIER) return false;
  return options?.applyJudgedDonorFromRun !== runId;
}

/**
 * Apply every pending finding this book has, in the order they depend on.
 *
 * ⚠️ **`DETAIL_FIELDS` order, not insertion order, and that is a real bug
 * avoided rather than a tidiness preference.** `applyFinding` re-reads the work
 * each time, and refuses `seriesIndex` when the work has no series. A model that
 * returns the volume number before the series name — which it is free to do —
 * would have its volume number dropped on every book that had both to learn.
 * `DETAIL_FIELDS` puts `series` ahead of `seriesIndex` precisely so this
 * sequencing works, so this sorts by that list rather than trusting the array.
 *
 * Everything pending for the work is applied, not only what this run produced.
 * A finding left over from an earlier pass is a value the owner has already
 * declined to read once; leaving it queued forever helps nobody.
 */
export async function autoApplyFindings(
  db: D1Database,
  workId: number,
  userId: number | null,
  options?: AutoApplyOptions,
): Promise<AutoApplyReport> {
  const pending = await listFindings(db, workId, 'pending');

  const order = (f: ResearchFinding) => {
    const i = (DETAIL_FIELDS as readonly string[]).indexOf(f.field);
    // An unrecognised field sorts last rather than first. It cannot be depended
    // on by anything, and putting it ahead of `series` would be the one way to
    // reintroduce the bug this sort exists to prevent.
    return i === -1 ? DETAIL_FIELDS.length : i;
  };
  const ordered = [...pending].sort((a, b) => order(a) - order(b) || a.id - b.id);

  const report: AutoApplyReport = {
    applied: [],
    appliedFields: [],
    skipped: [],
    unusable: 0,
    held: 0,
  };

  for (const finding of ordered) {
    // ⚠️ Before anything is written: a match only a model believes in waits for
    // a person. Left `pending` and named, never marked accepted — see
    // `heldForPerson`.
    if (heldForPerson(finding.sourceTier, finding.runId, options)) {
      report.held += 1;
      report.skipped.push(
        `${finding.field}: copied from a donor row an AI judge was not confident about — waiting for a person to confirm it is the same book`,
      );
      continue;
    }

    const outcome = await applyFinding(db, finding, userId, 'auto');

    if (outcome.applied) {
      report.applied.push(outcome.applied);
      report.appliedFields.push(finding.field as DetailField);
      await markFinding(db, finding.id, 'accepted', userId, 'auto');
      continue;
    }

    report.skipped.push(`${finding.field}: ${outcome.skipped ?? 'nothing to do'}`);

    // ⚠️ Only `unusable` stays pending. The gap is still open, so the queue must
    // keep saying so — this is the one thing auto-apply refuses to paper over.
    // Everything else is closed, or the page nags about questions that already
    // have answers.
    if (outcome.reason === 'unusable') {
      report.unusable += 1;
    } else {
      await markFinding(db, finding.id, 'accepted', userId, 'auto');
    }
  }

  return report;
}

// ---------------------------------------------------------------------------
// Taking it back
// ---------------------------------------------------------------------------

/**
 * Un-apply one auto-applied finding.
 *
 * ## Why this can simply write null, and could not if anything else changed
 *
 * `applyFinding` writes **only into a blank** — every branch above refuses a
 * column that already had something in it. So the value before an auto-apply is
 * always known without storing it: it was empty. That is what makes undo a
 * one-liner instead of an audit log, and it is load-bearing. ⚠️ If a future
 * change ever lets `applyFinding` overwrite a non-blank column, this becomes
 * wrong and starts destroying data — the previous value would have to be
 * recorded at write time instead.
 *
 * ## Two invariants it has to keep
 *
 * 1. **A volume number cannot outlive its series.** `applyFinding` refuses to
 *    set `seriesIndexSort` when `series` is blank, so undoing a series must take
 *    the index with it or leave a state the forward path would never create.
 * 2. **Only the machine's own work is reachable.** `decided_how = 'auto'` gates
 *    both the finding lookup and `deleteAutoVerdict`, so a bulk undo can never
 *    reach a verdict somebody wrote by hand.
 */
export async function revertFinding(
  db: D1Database,
  finding: ResearchFinding,
): Promise<{ reverted: string | null; skipped: string | null }> {
  if (finding.decidedHow !== 'auto' || finding.reviewState !== 'accepted') {
    return { reverted: null, skipped: 'That was not applied automatically.' };
  }

  const field = finding.field as DetailField;

  // A `none`/`unknown` finding became a verdict, not a column. Withdrawing it
  // puts the question back on the worklist, which is exactly what undo means.
  if (verdictFor(finding.value.kind)) {
    const gone = await deleteAutoVerdict(db, finding.workId, field);
    await markFinding(db, finding.id, 'rejected', null, 'human');
    return gone
      ? { reverted: `Withdrew the recorded answer for ${field}.`, skipped: null }
      : { reverted: null, skipped: 'That answer had already been changed by hand.' };
  }

  const work = await getWork(db, finding.workId);
  if (!work) return { reverted: null, skipped: 'That book no longer exists.' };

  // ⚠️ Invariant 3, added 2026-08-19: undo may take back what THIS finding
  // wrote and must never take back a person's typing. `applyFinding` writes the
  // printed form only when the finding quoted one verbatim, so the proof is
  // exact — the column still holds this finding's own value. A `Volume 07`
  // somebody typed by hand does not match any finding and survives.
  const printedIsOurs =
    typeof finding.value.value === 'string' &&
    typeof work.seriesIndexDisplay === 'string' &&
    work.seriesIndexDisplay.trim() === finding.value.value.trim();
  const clearPrinted = printedIsOurs ? { seriesIndexDisplay: null } : {};

  switch (field) {
    case 'firstPublished':
      await updateWork(db, work.id, { firstPublished: null });
      break;
    case 'series':
      // See invariant 1. Both, together, or neither.
      await updateWork(db, work.id, { series: null, seriesIndexSort: null, ...clearPrinted });
      break;
    case 'seriesIndex':
      await updateWork(db, work.id, { seriesIndexSort: null, ...clearPrinted });
      break;
    case 'description':
      await updateWork(db, work.id, { description: null });
      break;
  }

  // Rejected, so a later run proposes it again rather than treating the question
  // as settled. Marked `human`, because throwing it away *is* a person's act —
  // the one act this whole feature preserved.
  await markFinding(db, finding.id, 'rejected', null, 'human');
  return { reverted: `Cleared ${field}.`, skipped: null };
}

export { ResearchError };
