/**
 * One audiobook-association tick — the thing the cron, the admin route and the
 * on-add hook all call.
 *
 * Step 8 of `catalog-platform/docs/info/audiobook-association-route.md` §9.
 * The DECISIONS are `planAudiobookSweep` in `@lc/core` and the WRITES are
 * `applyAudiobookSweepPlan` in `@lc/db`; what lives here is everything between
 * them that a script never needed — the fetch, the guards, the run row, and the
 * mode ladder.
 *
 * ## ⚠️ ONE tick, TWO halves — added 2026-09-05
 *
 * The same tick now also refreshes `series_volume` / `series_check` from the
 * SAME parsed CSV (`planSeriesVolumes` in `@lc/core`, `applySeriesVolumePlan` in
 * `@lc/db`) — platform inventory §7 row #2, *"same input, same fetch, same
 * instance pair … it costs one function"*. It costs one extra D1 read and no
 * second fetch, and it is folded in here rather than given a cron of its own for
 * the reason that row ends on: **two audiobook-derived tables that fall out of
 * step is a worse bug than either being stale.**
 *
 * 🔴 **Two switches, changed 2026-12-01.** Until then this paragraph argued for
 * one: `AUDIOBOOK_SWEEP_MODE` decided both halves, because a second variable
 * would allow a state nobody could read off `/api/health`. The series half now
 * has its own, `AUDIOBOOK_SERIES_MODE` (off | shadow | enforce, fails closed to
 * `off`), because the sweep is to REPLACE pipeline STEP 11 and this half is not
 * part of what STEP 11 does:
 *
 * - it writes `series_volume` and `series_check`, tables STEP 11 has never
 *   written, so enforcing the replacement would also have started something new;
 * - its `series_check` upsert has no guard for a hand-made row (`series_volume`
 *   protects `source = 'manual'`, `series_check` protects nothing);
 * - it folds names by `normaliseTitle` alone and skips the series canon, so a
 *   series can be recorded "never heard of" here while the holdings half, which
 *   applies the canon, holds live rungs for it.
 *
 * The state that used to be unreadable is published:
 * `/api/health` → `audiobookSweep.seriesVolumes.mode`. The switch only ever
 * NARROWS: a tick whose own mode is `shadow` (or a dry run) writes nothing,
 * whatever this one says. And the holdings half never reads it: what it plans,
 * writes, records and answers is the same under all three values.
 *
 * ⚠️ The two halves share a TICK, not a FATE. Each is planned and applied in its
 * own `try`/batch, so a missing or unreadable `series_volume` table records
 * `seriesVolumes.detail` and leaves the holdings the work pages draw from
 * untouched.
 *
 * ## 🔴 Every run fetches unconditionally — shadow since 2026-09-06, all since 2026-12-01
 *
 * No run sends `If-None-Match`, in any mode or scope. A `304` says the CSV did
 * not change; it says nothing about OUR side. STEP 11 re-plans and heals on
 * every run, and a conditional GET cannot: a library title edited, an alias
 * added, an ingest that deferred its association, a batch that failed — all of
 * them would have waited for the sibling catalog's next publish (median 14.8 h,
 * up to 12 days). The on-add hook fetches too, because it has no rows to plan
 * with otherwise (0470 caches none): measured 2026-12-01 on the main instance,
 * every one of its 24 runs to date was answered `304` and planned nothing. The
 * price is about 1.6 MB per run. The etag is still stored and recorded, as
 * information: it is how a replay is told from news.
 *
 * ⚠️ A tick that fetched unconditionally and got the SAME body back records
 * `detail: "… (unchanged-replayed)"` and does **not** re-stamp the snapshot's
 * `fetched_at` — otherwise `snapshotAgeHours` would sit at zero forever and stop
 * being able to say the sibling pipeline had died.
 *
 * ## 🔴 Why the guards, and why they are not "defensive programming"
 *
 * The sweep's stale phase marks every holding it did not reproduce. In a script
 * that is safe, because a missing file makes the script exit 1 in front of the
 * person who started it. **A Worker's failure mode is worse than a missing file,
 * because it looks like success**: a Pages deploy mid-flight, a truncated body,
 * or an origin error page served with a `200` each yields a parse that "worked"
 * and returned few or zero rows — and the sweep would then mark EVERY holding in
 * the catalog stale, on both instances, with nobody watching (§6.2).
 *
 * | # | Guard | Rule |
 * |---|---|---|
 * | 1 | **Zero audiobook rows** | abort, `failed: empty snapshot`, write nothing. The script's own check, ported exactly. Also the index Worker's rule: *"zero rows is a failed export, not an empty catalog"* |
 * | 2 | **Mass drift** | more than **3%** fewer rows than the last successful full run aborts with `failed: drift` and BOTH numbers. Precedent: `drive_role_parity.py`'s `MASS_DRIFT_CAP=3`. A catalog does not lose 3% of its rows between ticks; a broken fetch does. It must not block for ever on a REAL shrink, so an admin run with `acceptRows: <that exact count>` accepts that one count and re-baselines |
 * | 3 | **A scoped run stales nothing** | enforced in the planner as a TYPE, not here — `scope: { kind: 'works' }` produces zero stale entries and `packages/core/test/audiobook-sweep-scope.test.ts` pins it |
 * | 4 | **Zero WORKS read** | abort, `failed: empty-read`. ⚠️ Not in §6.2 — added because phase 0 measured it: one `--remote` run returned `0 work(s) in the REMOTE database` and **exited 0**, wrangler handing back an empty result set with no error. Re-running gave the full 411. In a Worker the same empty read reaches the stale sweep with nothing to reproduce, which is guard 1's disaster arriving through the other door |
 * | 5 | **Header** | a CSV without one of the columns the parser reads aborts with `failed: header` before anything is parsed. A renamed column still yields every row, with that field empty in all of them, and drift sees nothing |
 * | 6 | **Short read** | fewer than **95%** of the works the last successful full run read aborts with `failed: short-read`. Guard 4 only sees a read of zero. A real deletion that size is accepted by an admin run with `acceptWorks: <that exact count>` |
 * | 7 | **Stale cap** | a full run that would mark stale more than the larger of **5 rows and 10%** of the live edition rows, or of the live rung rows, writes NOTHING and records `failed: stale cap` with both numbers. The last line: it does not care why the plan is wrong. One admin run with `allowStale: true` may pass it, that run only |
 *
 * ⚠️ **All of them cover the series-volume half too**, and most of them for free:
 * it is planned after every guard has passed, so a refused
 * tick has already returned with nothing written. Guard 3 it
 * gets in its own form — a scoped run plans NONE of it, because a
 * `series_check` row is a per-series claim that a source was consulted and a run
 * that looked at one book has consulted nothing about the rest.
 *
 * ⚠️ **The snapshot is written only by a full run that SUCCEEDED** — in `enforce`
 * after the holdings batch landed, in `shadow` after the whole plan was computed.
 * Never by a refused fetch, an on-add run, a rehearsal, or a tick whose batch
 * failed. A snapshot from any of those would poison the drift baseline: the next
 * tick would compare against a number no full run ever stood behind.
 *
 * ## ⚠️ It never throws — and that is a promise to `scheduled()`
 *
 * A scheduled invocation has no user and no response to put an error in, and
 * (measured in the sibling project 2026-08-13) a scheduled Worker's logs
 * defeated three separate `wrangler tail` attempts. Every failure is folded into
 * the returned result AND into the `audiobook_sweep_run` row, which is the
 * surface `/api/health` reads. A refused run is still a run and still gets a
 * row: *"the sweep did nothing because the fetch came back with 40 rows"* and
 * *"the sweep has not fired at all"* are different facts with different fixes.
 *
 * ## ⚠️ Where this DEVIATES from the design, stated out loud
 *
 * §3.3 says the on-add hook *"must never fetch 1.4 MB — it reads the cached
 * snapshot, and if there is none it records `deferred: no snapshot`"*, and §4.3
 * prices the per-work path at *"no external call at all when the snapshot is
 * warm"*. **Both sentences assume the parsed ROWS are cached somewhere, and
 * migration 0470 caches only the `etag`, the `fetched_at` and the `row_count`**
 * — which is exactly what step 6 of §9 specifies. There is no row store, so
 * there is nothing warm to read.
 *
 * The choice made here, and why: **the scoped run fetches, like the cron does.**
 * §4.3's objection to fetching was that it would slow the add;
 * `ctx.waitUntil` already answers that, because the person's response has gone
 * out before any of this starts. What is genuinely spent is one 1.6 MB GET per
 * book added — and books are added a handful of times a day, against a cron that
 * fetches six times a day regardless. Paying that to close the owner's *"it
 * didn't associate right away"* is the trade the whole route exists to make.
 *
 * 🔴 **The follow-up this leaves open:** a KV row cache would make the hook free
 * and is what the design assumed. It is deliberately NOT built here — a new
 * binding on both instances is its own change, and shadow mode must land first.
 */

import {
  groupWorkAliases,
  missingAudiobookColumns,
  parseAudiobookCsv,
  planAudiobookSweep,
  planSeriesVolumes,
  type AudiobookRow,
  type SeriesVolumePlan,
  type SweepPlan,
  type SweepScope,
  type SweepWork,
} from '@lc/core';
import {
  applyAudiobookSweepPlan,
  applySeriesVolumePlan,
  finishAudiobookSweepRun,
  lastSuccessfulFullSweep,
  readAudiobookSnapshot,
  readAudiobookSweepInputs,
  readSeriesVolumeRows,
  saveAudiobookSnapshot,
  startAudiobookSweepRun,
  type AudiobookSweepTrigger,
} from '@lc/db';
import { canonicalSeries, seriesCanonEntryCount } from '@lc/universes';
import type { Env } from '../env.js';

/**
 * ⚠️ Must match `wrangler.toml`'s `crons` entry in BOTH `[triggers]` blocks
 * EXACTLY — `scheduled()` dispatches on the string and does nothing for one it
 * does not know, so a drift makes the sweep stop firing while both files still
 * look correct. `audiobook-cron.test.ts` reads the toml and proves it.
 *
 * **Four-hourly, not hourly**: the sibling catalog's CSV changes less than once a
 * day, and every tick fetches and plans the whole of it. Six a day bound how long
 * a library-side edit waits to be healed.
 *
 * **Minute 23**, and neither `:00` nor `:07`. Not `:00` because the whole world
 * fires there (the details sweep's own comment says so); not `:07` because that
 * is where the details sweep already lives, and the games repo records that two
 * cron invocations in the same minute compete for the same subrequest budget.
 */
export const AUDIOBOOK_SWEEP_CRON = '23 */4 * * *';

/**
 * Where the sibling catalog publishes itself.
 *
 * The same file as `audiobook_catalog/site/catalog.csv` — measured 2026-09-05,
 * the live bytes equal the disk bytes apart from line endings, and the shared
 * parser skips `\r`, so **the script and the route see identical rows over both
 * transports**. That equality is what makes "one canonical implementation" true
 * rather than aspirational (§3.2).
 *
 * ⚠️ Deliberately NOT the index Worker, which really does hold audiobook rows:
 * its push schema is `.strict()` and carries **no narrator and no
 * `series_index_display`** by POLICY (*"ownership does not travel"*), and using
 * it would mean widening the estate's default-deny privacy projection to solve
 * a plumbing problem. §3.1 has the full three reasons.
 */
export const AUDIOBOOK_CSV_URL = 'https://audiobooks.heygabi.ai/catalog.csv';

/**
 * How far below the last successful row count a fetch may land before it is
 * treated as broken rather than as news. Percent.
 *
 * Borrowed from `drive_role_parity.py`'s `MASS_DRIFT_CAP = 3`, and the reasoning
 * transfers exactly: a curated catalog does not lose 3% of its rows between two
 * ticks four hours apart. A truncated body does.
 */
export const MASS_DRIFT_CAP_PERCENT = 3;

/**
 * How few works a read may return, as a share of what the last successful full
 * run read, before it is a short read rather than a smaller catalogue. Percent.
 */
export const SHORT_READ_FLOOR_PERCENT = 95;

/**
 * The stale cap: a full run may mark stale at most the larger of these two, per
 * table. The row floor keeps a small table workable (two of twelve rungs going
 * away is an ordinary edit); the percentage is what protects a real one.
 */
export const STALE_CAP_ROWS = 5;
export const STALE_CAP_PERCENT = 10;

/** Would marking `stales` of `live` rows stale go over the cap? Strictly more than. */
export function overStaleCap(stales: number, live: number): boolean {
  return stales > Math.max(STALE_CAP_ROWS, (live * STALE_CAP_PERCENT) / 100);
}

/**
 * 🔴 **The `enforce` gate, as a number — one home for it.**
 *
 * *"≥42 shadow ticks with ZERO divergences on BOTH halves"*, from §8 phase 2 of
 * `catalog-platform/docs/info/audiobook-association-route.md` and
 * `docs/access/audiobook-sweep.md` §6. Published on `/api/health` beside the
 * achieved counts so the page answers the flip question outright instead of
 * making a reader hold the requirement in their head — the failure mode of
 * 2026-09-06, when *"42"* was quoted back as if it were a reading.
 *
 * ⚠️ It is 42 because the gate was written as *"a week at four-hourly"*. The
 * arithmetic only holds because shadow fetches unconditionally; while every
 * tick could `304`, six ticks a day bought about three.
 */
export const AUDIOBOOK_SWEEP_GATE_TICKS = 42;

/** How long the origin has to answer before the tick gives up on it. */
const FETCH_TIMEOUT_MS = 20_000;

/**
 * The ladder, per the estate's enforcement rule: off → shadow → enforce, flipped
 * only on measured equality and never as a side effect of an unrelated deploy.
 *
 * - **`off`** — costs nothing and asks nothing. No fetch, no run row.
 * - **`shadow`** — computes the plan and **writes nothing** to the holding tables;
 *   the counts land in `audiobook_sweep_run.detail_json` (`plan`, and
 *   `seriesVolumes` for the other half), which is what makes a shadow tick
 *   evidence rather than a no-op. STEP 11 of the audiobook pipeline is still doing
 *   the writing.
 * - **`enforce`** — the holdings plan is applied. Whether the series half is too
 *   is `AUDIOBOOK_SERIES_MODE`'s decision.
 */
export type AudiobookSweepMode = 'off' | 'shadow' | 'enforce';

/**
 * ⚠️ **Fails CLOSED, unlike `GABI_EDGE` and unlike `BILLING_POLICY`.** An
 * unset, misspelt or unrecognised value resolves to `off`, because the thing on
 * the other side of this switch marks holdings stale across a whole catalog.
 * The billing switch fails open on purpose — its worst case is spending 4¢ — and
 * the reasoning does not transfer to a switch whose worst case is a page telling
 * the owner he does not own books that are in the house.
 */
export function audiobookSweepMode(env: Pick<Env, 'AUDIOBOOK_SWEEP_MODE'>): AudiobookSweepMode {
  const raw = (env.AUDIOBOOK_SWEEP_MODE ?? '').trim().toLowerCase();
  if (raw === 'shadow') return 'shadow';
  if (raw === 'enforce') return 'enforce';
  return 'off';
}

/**
 * The series half's own switch, as it takes effect. Fails closed like the one
 * above, and is capped by it: a tick that writes no holdings (`off`, `shadow`)
 * writes no series rows either, so `shadow — nothing written` stays true of the
 * whole tick. This is the value `/api/health` publishes.
 */
export function audiobookSeriesMode(
  env: Pick<Env, 'AUDIOBOOK_SWEEP_MODE' | 'AUDIOBOOK_SERIES_MODE'>,
): AudiobookSweepMode {
  const own = audiobookSweepMode({ AUDIOBOOK_SWEEP_MODE: env.AUDIOBOOK_SERIES_MODE });
  const sweep = audiobookSweepMode(env);
  if (own === 'off' || sweep === 'off') return 'off';
  return own === 'enforce' && sweep === 'enforce' ? 'enforce' : 'shadow';
}

/**
 * What a tick decided.
 *
 * ⚠️ `state` is the vocabulary `audiobook_sweep_run.state` stores, and it is
 * deliberately NOT constrained by a CHECK in the schema — see migration 0470 for
 * why. `detail` carries the WHY in one short phrase, and it is what tells the
 * four different silences apart.
 */
export type SweepRunState = 'applied' | 'shadow' | 'in-sync' | 'skipped' | 'failed';

export interface AudiobookSweepRunResult {
  state: SweepRunState;
  /** One phrase: 'empty snapshot', 'header', 'drift', 'empty-read', 'short-read', 'stale cap', 'mode off', … */
  detail: string | null;
  trigger: AudiobookSweepTrigger;
  mode: AudiobookSweepMode;
  /** Null when the tick never opened a run row (mode `off`). */
  runId: number | null;
  /** Counts only — see `planCounts`. Null when no plan was computed. */
  plan: PlanCounts | null;
  /** Holdings written. Null in shadow, in a dry run, in sync, and on a refusal. */
  written: { statements: number; transitions: number } | null;
  /**
   * The OTHER half of the same tick — `series_volume` / `series_check`. Null
   * when the tick never got as far as planning anything (mode off, a refused
   * fetch, a failed guard).
   */
  seriesVolumes: SeriesVolumeRunCounts | null;
  snapshot: { etag: string | null; rowCount: number } | null;
}

/**
 * The series-volume half of a tick, as numbers.
 *
 * 🔴 **Counts only, exactly as `PlanCounts` is** — `detail_json` is read back by
 * `/api/health`, which is unauthenticated on purpose, and a shape carrying
 * volume titles would be one careless spread away from publishing what the
 * household reads. The numbers below are exactly the ones
 * `npm run backfill:series-volumes -- --remote` prints, which is what makes the
 * parity check a comparison somebody can actually do.
 */
export interface SeriesVolumePlanCounts {
  /** Our series considered — the script's `N series in the … database`. */
  seriesCount: number;
  /** Series the sibling catalog knows. */
  found: number;
  /** Series it has never heard of — recorded as `not_found`, not as silence. */
  notFound: number;
  volumeUpserts: number;
  checkUpserts: number;
  /** Volumes this run had not seen before — the script's `N volume(s) …`. */
  newVolumes: number;
  /** Rows left alone because a person entered them. */
  manualSkipped: number;
  /** Statements the plan renders to — what the script's dry run counts. */
  statements: number;
}

export interface SeriesVolumeRunCounts {
  /**
   * 🔴 Null under a SCOPED run. Guard 3, applied to this half: a run that looked
   * at one book has no standing to re-answer *"what volumes does the sibling
   * catalog know?"* for the whole catalogue, and `series_check` is a per-series
   * claim that a source was consulted. The cron owns it.
   */
  planned: SeriesVolumePlanCounts | null;
  /** Statements written. Null in shadow, in a dry run, and on a refusal. */
  written: number | null;
  /** One phrase when nothing was planned. */
  detail: string | null;
}

/**
 * The plan, as numbers.
 *
 * 🔴 **Counts and names, never the matched rows themselves.** `detail_json` is
 * read back by `/api/health`, which is unauthenticated on purpose; a shape that
 * carried edition titles would be one careless `...detail` away from publishing
 * what the household listens to. The numbers below are exactly the ones the
 * script's dry run prints, which is what makes the phase-1 gate ("the route's
 * plan equals the script's plan on the same CSV") a comparison somebody can
 * actually do.
 */
export interface PlanCounts {
  workCount: number;
  audiobookCount: number;
  matched: number;
  missed: number;
  byVia: { exact: number; alias: number; containment: number };
  viaAliasCount: number;
  multiEdition: number;
  editionUpserts: number;
  editionStales: number;
  rungUpserts: number;
  rungStales: number;
  seriesWithRungs: number;
  /** Series a SCOPED run declined to write rungs for, by name. Always empty under a full sweep. */
  foldSeriesDeferred: string[];
  /**
   * §2.4's guard: the route's series canon is as fresh as the last DEPLOY while
   * the script's is as fresh as the last `git pull` of catalog-platform, and
   * when they disagree the ROUTE is the stale one. A deploy that shipped an
   * empty canon is then visible in one curl rather than as a page full of
   * `AUDIO?` months later.
   */
  seriesCanonEntries: number;
}

function planCounts(plan: SweepPlan): PlanCounts {
  const r = plan.report;
  return {
    workCount: r.workCount,
    audiobookCount: r.audiobookCount,
    matched: r.matched.length,
    missed: r.missed.length,
    byVia: r.byVia,
    viaAliasCount: r.viaAliasCount,
    multiEdition: r.multiEdition.length,
    editionUpserts: plan.editionUpserts.length,
    editionStales: plan.editionStales.length,
    rungUpserts: plan.rungUpserts.length,
    rungStales: plan.rungStales.length,
    seriesWithRungs: r.rungs.length,
    foldSeriesDeferred: r.foldSeriesDeferred,
    seriesCanonEntries: seriesCanonEntryCount,
  };
}

function seriesVolumePlanCounts(plan: SeriesVolumePlan): SeriesVolumePlanCounts {
  const r = plan.report;
  return {
    seriesCount: r.seriesCount,
    found: r.found,
    notFound: r.notFound,
    volumeUpserts: plan.writes.filter((w) => w.kind === 'volume').length,
    checkUpserts: plan.writes.filter((w) => w.kind === 'check').length,
    newVolumes: r.newVolumes,
    manualSkipped: r.manualSkipped,
    statements: plan.writes.length,
  };
}

export interface AudiobookSweepRunOptions {
  trigger: AudiobookSweepTrigger;
  /**
   * 🔴 `{ kind: 'all' }` may only be passed by something that has looked at the
   * whole catalog — the cron and the admin route. The on-add hook passes
   * `{ kind: 'works', ids }` and therefore marks nothing stale (§6.2 guard 3).
   */
  scope?: SweepScope;
  /**
   * Compute and record the plan, write nothing — the admin route's `dryRun`.
   * Independent of the mode: `enforce` + `dryRun` is how somebody checks what
   * enforcing would do before flipping the var.
   */
  dryRun?: boolean;
  /**
   * Accepted and without effect since 2026-12-01: it used to skip
   * `If-None-Match`, and no run sends one any more. Kept so that the documented
   * `{"dryRun":true,"force":true}` goes on meaning what it says.
   */
  force?: boolean;
  /**
   * Let THIS run past the stale cap. Honoured for `trigger: 'admin'` only, and
   * for nothing but the cap: every other guard still applies.
   */
  allowStale?: boolean;
  /**
   * Let THIS run past the drift guard, if and only if the catalogue has exactly
   * this many rows. A run that then succeeds in full re-baselines on it. Honoured
   * for `trigger: 'admin'` only. The exact count, not a yes: a yes given for one
   * shrink must not cover a broken body that arrives a second later.
   */
  acceptRows?: number | undefined;
  /** The same for the short-read guard: exactly this many works. Admin only. */
  acceptWorks?: number | undefined;
}

/**
 * One tick. **Never rejects** — the returned result is the whole report.
 */
export async function runAudiobookSweep(
  env: Env,
  opts: AudiobookSweepRunOptions,
): Promise<AudiobookSweepRunResult> {
  const trigger = opts.trigger;
  const mode = audiobookSweepMode(env);
  const scope: SweepScope = opts.scope ?? { kind: 'all' };
  const dryRun = opts.dryRun === true;
  // The overrides belong to a person at the admin route. A cron or an on-add run
  // that carried one is a bug, and it does not get through.
  const allowStale = trigger === 'admin' && opts.allowStale === true;
  const acceptRows = trigger === 'admin' ? opts.acceptRows : undefined;
  const acceptWorks = trigger === 'admin' ? opts.acceptWorks : undefined;

  const base = {
    trigger,
    mode,
    runId: null as number | null,
    plan: null as PlanCounts | null,
    written: null as { statements: number; transitions: number } | null,
    seriesVolumes: null as SeriesVolumeRunCounts | null,
    snapshot: null as { etag: string | null; rowCount: number } | null,
  };

  // `off` costs nothing and asks nothing — not even a run row. A row per tick
  // saying "the switch is off" is six rows a day restating a var anybody can
  // read on `/api/health`.
  if (mode === 'off') {
    return { ...base, state: 'skipped', detail: 'mode off' };
  }

  let runId: number | null = null;
  try {
    runId = await startAudiobookSweepRun(env.DB, trigger);
  } catch (err) {
    // No run row means no record — but a tick that cannot open a row cannot
    // write holdings either, so refusing here is the safe direction.
    return { ...base, state: 'failed', detail: `run row failed: ${message(err)}` };
  }

  const finish = async (
    result: Omit<AudiobookSweepRunResult, 'trigger' | 'mode' | 'runId'>,
  ): Promise<AudiobookSweepRunResult> => {
    const full: AudiobookSweepRunResult = { ...result, trigger, mode, runId };
    try {
      await finishAudiobookSweepRun(env.DB, runId as number, {
        state: full.state,
        detail: {
          detail: full.detail,
          trigger,
          mode,
          scope: scope.kind,
          dryRun,
          seriesMode: audiobookSeriesMode(env),
          plan: full.plan,
          written: full.written,
          seriesVolumes: full.seriesVolumes,
          snapshot: full.snapshot,
        },
      });
    } catch {
      // The row stays `running`, which is itself diagnostic (see 0470). There is
      // nowhere better to put this and throwing would break the one promise this
      // function makes.
    }
    return full;
  };

  try {
    // ⚠️ Not caught: "could not read the baseline" is not "there is none". A
    // swallowed error here would switch the drift guard off for that tick.
    const previous = await readAudiobookSnapshot(env.DB);

    // ── The fetch ─────────────────────────────────────────────────────────
    //
    // 🔴 **No `If-None-Match`, in any mode or scope.** See the header: a `304` is
    // a fact about the CSV, and what has to be healed may be on our side. There
    // is nothing stored to plan over instead: 0470's `audiobook_snapshot` holds an
    // `etag`, a `fetched_at` and a `row_count`, no rows.
    let res: Response;
    try {
      res = await fetch(AUDIOBOOK_CSV_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    } catch (err) {
      return finish({ ...base, state: 'failed', detail: `fetch failed: ${message(err)}` });
    }

    if (!res.ok) {
      // ⚠️ Recorded, never thrown. An origin error is news, not an exception. A
      // `304` nobody asked for lands here too: it carries no rows, so nothing was
      // checked, and calling it `skipped` would let the sweep stop in silence.
      return finish({ ...base, state: 'failed', detail: `origin answered ${res.status}` });
    }

    const text = await res.text().catch(() => '');
    const etag = res.headers.get('etag');

    // ── Guard 5: a column the parser reads is missing ─────────────────────
    //
    // Before anything is parsed: the parser does not mind, it returns every row
    // with that field empty. A body of nothing at all is left to guard 1, whose
    // name for it is the better one.
    const missing = text.trim() === '' ? [] : missingAudiobookColumns(text);
    if (missing.length > 0) {
      return finish({
        ...base,
        state: 'failed',
        detail:
          `header: the audiobook catalogue has no column ${missing.join(', ')}. Nothing was` +
          ' written. Either the body is not the catalogue, or its columns were renamed:' +
          ' then AUDIOBOOK_CSV_COLUMNS and the parser have to follow.',
      });
    }

    const audiobooks = parseAudiobookCsv(text);

    // ── Guard 1: zero rows is a failure, not an empty catalog ─────────────
    if (audiobooks.length === 0) {
      return finish({
        ...base,
        state: 'failed',
        detail: 'empty snapshot',
      });
    }

    /** What an admin override let through. Ends up in the recorded detail. */
    const notes: string[] = [];

    // ── Guard 2: mass drift ───────────────────────────────────────────────
    if (previous && previous.rowCount > 0) {
      const floor = previous.rowCount * (1 - MASS_DRIFT_CAP_PERCENT / 100);
      if (audiobooks.length < floor) {
        const numbers =
          `${audiobooks.length} rows against ${previous.rowCount} last time` +
          ` (cap ${MASS_DRIFT_CAP_PERCENT}%)`;
        if (acceptRows !== audiobooks.length) {
          return finish({
            ...base,
            state: 'failed',
            detail:
              `drift: ${numbers}. Nothing was written. If the audiobook catalogue really` +
              ` shrank, an admin run with {"acceptRows":${audiobooks.length}} accepts exactly` +
              ' that count once and makes it the new baseline.',
            snapshot: { etag, rowCount: audiobooks.length },
          });
        }
        notes.push(`drift accepted: ${numbers}`);
      }
    }

    // ── The database side ─────────────────────────────────────────────────
    const rows = await readAudiobookSweepInputs(env.DB, scope);

    // ── Guard 4: a zero-WORKS read is a refused run, not a stale sweep ────
    if (rows.works.length === 0) {
      return finish({ ...base, state: 'failed', detail: 'empty-read' });
    }

    // ── Guard 6: a works read far smaller than the last full run's ────────
    const lastFull = await lastSuccessfulFullSweep(env.DB);
    if (lastFull && rows.works.length * 100 < lastFull.workCount * SHORT_READ_FLOOR_PERCENT) {
      const numbers =
        `${rows.works.length} works against ${lastFull.workCount} last time` +
        ` (floor ${SHORT_READ_FLOOR_PERCENT}%)`;
      if (acceptWorks !== rows.works.length) {
        const again = notes.length > 0 ? `"acceptRows":${audiobooks.length},` : '';
        return finish({
          ...base,
          state: 'failed',
          detail:
            `short-read: ${numbers}. Nothing was written. If the works really were removed,` +
            ` an admin run with {${again}"acceptWorks":${rows.works.length}} accepts exactly` +
            ' that count once.',
          snapshot: { etag, rowCount: audiobooks.length },
        });
      }
      notes.push(`short read accepted: ${numbers}`);
    }

    const plan = planAudiobookSweep({
      works: rows.works,
      aliases: groupWorkAliases(rows.aliasRows),
      audiobooks,
      existingEditions: rows.existingEditions,
      existingRungs: rows.existingRungs,
      // ⚠️ The GENERATED copy, out of `@lc/universes` — never `@lc/core`, which
      // holds no data, and never a cross-repo read, which a Worker cannot do.
      // §2.4 states the skew out loud: when the two callers disagree about a
      // series name, the ROUTE is the stale one.
      canonicalSeries,
      scope,
    });

    const counts = planCounts(plan);

    // ── Guard 7: the stale cap ────────────────────────────────────────────
    //
    // The last line, and the only one that does not ask WHY the plan looks the
    // way it does. A scoped run stales nothing, so it cannot meet it. It applies
    // in shadow and in a dry run too (with the counts on the row), so a rehearsal
    // before the flip shows exactly what the real tick would refuse.
    const liveEditions = rows.existingEditions.filter((r) => !r.staleAt).length;
    const liveRungs = rows.existingRungs.filter((r) => !r.staleAt).length;
    if (
      scope.kind === 'all' &&
      (overStaleCap(plan.editionStales.length, liveEditions) ||
        overStaleCap(plan.rungStales.length, liveRungs))
    ) {
      const numbers =
        `${plan.editionStales.length} of ${liveEditions} live editions and` +
        ` ${plan.rungStales.length} of ${liveRungs} live rungs`;
      if (!allowStale) {
        const again = notes.length > 0 ? ' beside the accept flag this run needed' : '';
        return finish({
          ...base,
          state: 'failed',
          detail:
            `stale cap: this run would mark ${numbers} stale (cap: the larger of` +
            ` ${STALE_CAP_ROWS} rows and ${STALE_CAP_PERCENT}%). Nothing was written. Find out` +
            ' why first; if the change is real, one admin run with {"allowStale":true}' +
            `${again} applies it.`,
          plan: counts,
          snapshot: { etag, rowCount: audiobooks.length },
        });
      }
      notes.push(`stale cap passed: ${numbers}`);
    }

    // 🔴 **A REPLAY: the same body as last time.** The etag matched and the parse
    // produced the same number of rows, so this plan was computed over a CSV that
    // has not moved since the last successful full run. It is still evidence —
    // the planner really ran, over the really-live CSV — but a reader must be able
    // to tell it from a tick that saw something new, or *"42 shadow ticks"* would
    // silently become *"42 readings of one CSV"*.
    const replayed =
      previous !== null &&
      etag !== null &&
      previous.etag !== null &&
      etag === previous.etag &&
      audiobooks.length === previous.rowCount;

    // ⚠️ Called only once a FULL run has succeeded, at the two places below where
    // that is true. A snapshot from anything less would poison the drift baseline
    // for every tick after it.
    //
    // ⚠️ **And not at all on a replay.** `fetched_at` answers *"how old is our
    // picture of the sibling catalog"* — the migration says so in as many words,
    // and `/api/health` derives `snapshotAgeHours` from it. Re-stamping it every
    // four hours with a body we already had would peg that number near zero
    // forever and destroy the one signal that says the sibling pipeline has
    // stopped publishing. `etag` and `row_count` are identical by definition
    // here, so the write would change nothing else.
    //
    // A failed save is recorded, not thrown: the holdings have landed, and the
    // old baseline simply stays for the next tick.
    const saveBaseline = async (): Promise<void> => {
      if (scope.kind !== 'all' || dryRun || replayed) return;
      try {
        await saveAudiobookSnapshot(env.DB, { etag, rowCount: audiobooks.length });
      } catch (err) {
        notes.push(`snapshot not saved: ${message(err)}`);
      }
    };

    /** The other half. Always LAST: nothing it does can precede a holdings write. */
    const seriesHalf = (): Promise<SeriesVolumeRunCounts> =>
      runSeriesHalf(env, {
        scope,
        works: rows.works,
        audiobooks,
        write: mode === 'enforce' && !dryRun,
      });

    const detailOf = (lead: string | null): string | null =>
      [...(lead ? [lead] : []), ...notes].join('; ') || null;

    if (mode === 'shadow' || dryRun) {
      await saveBaseline();
      const seriesVolumes = await seriesHalf();
      return finish({
        ...base,
        state: 'shadow',
        // ⚠️ The `(unchanged-replayed)` suffix is the distinguishing marker, and
        // it is in `detail` because `detail` is where every other silence in
        // this function is told apart — the runbook's silence table reads this
        // one field.
        detail: detailOf(
          `${dryRun ? 'dry run' : 'shadow'} — nothing written` +
            (replayed ? ' (unchanged-replayed)' : ''),
        ),
        plan: counts,
        seriesVolumes,
        snapshot: { etag, rowCount: audiobooks.length },
      });
    }

    // ⚠️ The holdings' own verdict, and only theirs. It used to count the series
    // statements too; a state that moved with AUDIOBOOK_SERIES_MODE would make the
    // holdings half read differently under a switch that is not its own. What the
    // series half did stands beside it, in `seriesVolumes.written`.
    const nothingToDo =
      plan.editionUpserts.length === 0 &&
      plan.editionStales.length === 0 &&
      plan.rungUpserts.length === 0 &&
      plan.rungStales.length === 0;

    // One batch, and it throws when it fails: the catch below records it, and
    // neither the snapshot nor the series half is reached.
    const written = nothingToDo
      ? null
      : await applyAudiobookSweepPlan(env.DB, plan, {
          trigger,
          existingEditions: rows.existingEditions,
        });

    await saveBaseline();
    const seriesVolumes = await seriesHalf();

    return finish({
      ...base,
      state: nothingToDo ? 'in-sync' : 'applied',
      detail: detailOf(null),
      plan: counts,
      written: written && { statements: written.statements, transitions: written.transitions },
      seriesVolumes,
      snapshot: { etag, rowCount: audiobooks.length },
    });
  } catch (err) {
    // Belt and braces. Everything above is already caught; this is here because
    // the one guarantee this function makes to `scheduled()` is that it settles.
    return finish({ ...base, state: 'failed', detail: `sweep failed: ${message(err)}` });
  }
}

/**
 * The series-volume half of one tick: `series_volume` / `series_check`.
 *
 * Platform inventory §7 row #2. It reads the SAME parsed CSV and the SAME works,
 * so it costs one D1 read and no second fetch. It is called after the holdings
 * half is finished and it settles whatever happens, so nothing here can change
 * what that half wrote or said: a `series_volume` table that is missing or
 * unreadable is no reason to withhold the holdings the work pages draw from.
 *
 * 🔴 **Guard 3, applied to this half: a scoped run plans NONE of it.** A
 * `series_check` row is a per-series claim that a source was consulted, and a run
 * that looked at one book has not consulted anything about the rest of the
 * catalogue. The cron owns it. The other guards are inherited whole: a refused
 * tick has returned before it gets here.
 */
async function runSeriesHalf(
  env: Env,
  input: {
    scope: SweepScope;
    works: readonly SweepWork[];
    audiobooks: readonly AudiobookRow[];
    /** The tick itself is allowed to write: `enforce`, and not a rehearsal. */
    write: boolean;
  },
): Promise<SeriesVolumeRunCounts> {
  if (input.scope.kind !== 'all') {
    return { planned: null, written: null, detail: 'scoped run — the cron owns this half' };
  }
  const mode = audiobookSeriesMode(env);
  if (mode === 'off') {
    return { planned: null, written: null, detail: 'series mode off' };
  }

  const writes = mode === 'enforce' && input.write;
  let planned: SeriesVolumePlanCounts | null = null;
  try {
    const plan = planSeriesVolumes({
      works: input.works,
      audiobooks: input.audiobooks,
      existing: await readSeriesVolumeRows(env.DB),
    });
    planned = seriesVolumePlanCounts(plan);
    if (!writes || plan.writes.length === 0) return { planned, written: null, detail: null };
    // ⚠️ Its own batch, after the holdings': the two share a tick, not a fate.
    const applied = await applySeriesVolumePlan(env.DB, plan);
    return { planned, written: applied.statements, detail: null };
  } catch (err) {
    return {
      planned,
      written: planned ? 0 : null,
      detail: `series volumes failed: ${message(err)}`,
    };
  }
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// ---------------------------------------------------------------------------
// The on-add hook — §4.2, §4.3, §4.4
// ---------------------------------------------------------------------------

/**
 * What a caller that just created a work wants done about it.
 *
 * 🔴 **Explicit, never inferred.** §4.4: `routes/ingest.ts` is a bulk importer,
 * and one hook per row against a thousand-book import is a thousand index
 * builds. The choice is a REQUIRED argument rather than a default with an
 * opt-out, because the failure mode of forgetting it is invisible until
 * somebody imports a library.
 */
export type AssociationPolicy = 'per-work' | 'defer';

/**
 * Associate one freshly-created work with the audiobook catalog, in the
 * background.
 *
 * ⚠️ **`ctx.waitUntil`, never inline and never a queue** (§4.3). Inline would
 * make the person's add wait on a fetch, an index build and a match — which is
 * precisely "slowing the add". A Queue would be a new binding, a producer, a
 * consumer and a new failure domain on both instances, for one row.
 *
 * ⚠️ **`scope: { kind: 'works', ids: [workId] }`, and that is a TYPE-level
 * guarantee, not a promise.** This run has looked at one book, so it has no
 * standing to say any other row is gone: `planAudiobookSweep` produces zero
 * stale entries under this scope, and it emits a rung only where this run itself
 * corroborated the series — a scoped `fold` verdict is an ABSENCE of evidence
 * rather than weaker evidence, and writing it would downgrade a `work_match`
 * rung the cron had already earned. `packages/core/test/audiobook-sweep-scope.test.ts`
 * pins both.
 *
 * ⚠️ **In shadow mode this records what it WOULD do** and writes nothing — the
 * run row lands with `trigger = 'on-add'` and the plan in `detail_json`, which
 * is how the §8 gate can tell whether the hook is firing at all before it is
 * ever allowed to write.
 *
 * ⚠️ Nothing here can affect the response: the caller has already returned by
 * the time this runs, `runAudiobookSweep` never rejects, and a `waitUntil` that
 * refuses the promise is caught. A missing
 * `ExecutionContext` (a unit test, an unusual host) is a skipped hook and a log
 * line, never a thrown error inside somebody's book-add.
 */
export function associateWorkAfterAdd(
  // ⚠️ Structural, not `Context<AppBindings>` and not `ExecutionContext`. Hono's
  // `ExecutionContext` and the Workers runtime types have drifted apart
  // (`tracing` is required in one and absent in the other), so naming either
  // fails to typecheck at the call sites. The only thing this needs is a place
  // to register a promise, and asking for exactly that is both honest and
  // trivially fake-able in a test.
  c: { env: Env; executionCtx: { waitUntil(promise: Promise<unknown>): void } },
  workId: number,
  policy: AssociationPolicy,
): void {
  if (policy === 'defer') {
    // §4.4. The importer's rows are caught by the cron's next full sweep, which
    // is the backstop the design already relies on.
    //
    // ⚠️ **The design says "collect work ids and fire ONE `associateWorks(ids)`
    // at the end of the batch", and that is not implementable HERE** — measured
    // 2026-09-05: `routes/ingest.ts` has exactly one route and it creates ONE
    // work per request. The loop is in the external importer, so a Worker
    // invocation never sees a batch begin or end and has nothing to flush. The
    // deferral is therefore real and the batching is the cron's. If the importer
    // ever grows a multi-row body, THAT is where the batched call belongs.
    console.log(
      JSON.stringify({ evt: 'audiobook_associate', policy: 'defer', workId }),
    );
    return;
  }

  let ctx: { waitUntil(promise: Promise<unknown>): void } | null = null;
  try {
    ctx = c.executionCtx;
  } catch {
    ctx = null;
  }
  if (!ctx) {
    console.log(
      JSON.stringify({ evt: 'audiobook_associate', policy, workId, skipped: 'no execution ctx' }),
    );
    return;
  }

  const work = runAudiobookSweep(c.env, {
    trigger: 'on-add',
    scope: { kind: 'works', ids: [workId] },
  }).then(
    (run) =>
      console.log(
        JSON.stringify({ evt: 'audiobook_associate', policy, workId, state: run.state, detail: run.detail }),
      ),
    // Unreachable — `runAudiobookSweep` never rejects — and kept for the same
    // reason `scheduled()` keeps its catch: an unhandled rejection in a
    // background task is invisible in a way a request's never is.
    (err) => console.error('audiobook associate failed', workId, err),
  );
  try {
    ctx.waitUntil(work);
  } catch (err) {
    // The book IS added; only its background association is not registered, and
    // the next full tick heals that.
    console.error('audiobook associate not registered', workId, err);
  }
}
