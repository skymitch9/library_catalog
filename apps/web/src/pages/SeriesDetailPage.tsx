import { useCallback, useEffect, useState } from 'react';
import {
  completenessSentence,
  gapAudioLabel,
  gapEvidenceLabel,
  gapSkipLabel,
  gapsCountingAudio,
  gapsInPrint,
} from '@lc/core';
import {
  api,
  type AudioSeriesLink,
  type EditionRef,
  type OwnedTwice,
  type Me,
  type SeriesCompleteness,
  type SeriesGap,
  type SeriesHoldings,
  type SeriesLadderEntry,
  type SeriesReport,
  type SeriesScanResponse,
} from '../api.js';
import { describeError } from '../lib/errors.js';
import { Cover } from '../components/Cover.js';
// ⚠️ The chip vocabulary and the summary sentence are ONE vocabulary and live
// in one file — see `RungMedia`'s header for why it is not in this one.
import {
  GapMedia,
  Media,
  PHYSICAL,
  mediumPhrase,
  signatureShared,
} from '../components/RungMedia.js';
import { formatLabel } from '../lib/formats.js';

/**
 * One series as a ladder: every rung we hold, every rung we do not, in order.
 *
 * ## Why a ladder and not two lists
 *
 * "Owned" and "missing" as separate lists loses the one thing that makes a gap
 * legible — where it sits. *Beneath the Dragoneye Moons* reads 1 2 3 4 5 6 · 7
 * 8 · 9 10 · 11 · 12 13 · 14 15 16, and the shape of that line is the answer.
 * Two lists would say "you have ten and are missing six" and make you rebuild
 * the ordering in your head.
 *
 * ## Each missing rung says why it is believed missing
 *
 * Four verdicts, and the difference between them is the whole feature:
 *
 * | | |
 * |---|---|
 * | a hole between books you own | arithmetic, cannot be wrong |
 * | earlier than the lowest you own | arithmetic — a book 7 implies a book 1 |
 * | listed in the audiobook catalog | as good as that catalog |
 * | implied by a later volume on the list | as good as that catalog, one step further |
 *
 * ⚠️ The rung prints only a source worth naming (`gapEvidenceLabel` in
 * `@lc/core`); the other reasons are its colour (owner order 2026-12-31).
 *
 * ## ⚠️ A missing rung may be a book the owner already has — on audio
 *
 * Added 2026-08-11, and it is a bug fix rather than a feature. A book owned only
 * on audio has no `work` row here — migration 0010's `audiobook_holding` is
 * keyed on one — so it could not be represented and the ladder drew it as a
 * hole. `/series/The Stormlight Archive` read *"1 book of at least 5 — 6
 * missing"* while the household owned all seven of them. Migration 0090 caches
 * the answer on `(series, index)`, which is all a gap rung has, and the rungs
 * below now say so.
 *
 * ⚠️ **The rung stays on the missing side of the ladder**, and that is
 * deliberate: it genuinely is absent from *this* catalog, and "buy the
 * paperback" is still a decision somebody might make. What changes is the word
 * *missing* and the counts behind it.
 *
 * ⚠️ **A match that rests only on a folded series name renders AUDIO?**, the
 * same hedge a containment match already wears — see `signatureOf` below for the
 * flat claim that hedge exists to prevent.
 *
 * ⚠️ **…and since 2026-08-12 the owner can settle it** — `AudioLink` below, and
 * migration 0110. Not a loosening of the rail: the hedge exists because nothing
 * had corroborated the mapping, and for a series whose volumes the two catalogs
 * do not share *nothing ever can*, so the alternative was a permanent hedge on
 * books the owner had verified by hand. The rung then reads `'owner'` rather than
 * `'work_match'`, and says which.
 *
 * ## ⚠️ A rung can also be one the owner has decided never to own
 *
 * The three Patreon-era Completionist Chronicles shorts are not sold, so that
 * series read incomplete for ever. `completeness.skipped` holds those rungs;
 * they are drawn greyed, with the owner's reason and an undo, and they are out
 * of `gaps` so nothing counts them as missing. Migration 0100.
 *
 * ## What form we hold each rung in — and ⚠️ why it is not on every rung
 *
 * A rung can be held on paper, on a screen, on audio, or in several of those at
 * once, and the page shows it. It does **not** stamp every rung with a chip, and
 * that restraint is measured rather than tasteful. Against production
 * 2026-08-10: 156 editions, of which 39 are physical — and **every one of those
 * 39 is on a work with no series at all** (the children's board books). So every
 * series in the catalog today is uniformly ebook, and a chip on all 23 rungs of
 * *Blade Dance* saying EBOOK would be a label on the majority, which the sibling
 * Board Game Catalog states outright is a label nobody reads.
 *
 * So: `uniformMedia` below finds the case where every held rung has the same
 * answer, says it **once** in the summary, and leaves the rungs clean. The
 * moment one volume differs — the BackerKit import landing a hardback of book 3
 * — every rung starts carrying its chips and the odd one out is visible without
 * hunting. The page therefore says more as the shelf gets more interesting, not
 * less.
 */
export function SeriesDetailPage({
  name,
  me,
  onBack,
  backLabel = 'Series',
  onOpen,
}: {
  name: string;
  me: Me;
  onBack: () => void;
  /** Where back goes, named. A ladder reached from a book returns to the book. */
  backLabel?: string;
  onOpen: (workId: number) => void;
}) {
  const [report, setReport] = useState<SeriesReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [declaring, setDeclaring] = useState(false);

  const canEdit = me.capabilities.includes('editCatalog');
  // `suggestWishlist` (2026-08-16 split) — lets a `member` put a missing rung
  // on the wishlist (`MissingRung`'s "Want it") without needing `editCatalog`
  // for "Never buying it" / manual-volume actions, which stay canEdit-only.
  const canSuggest = me.capabilities.includes('suggestWishlist');
  // Same gate as `POST /works/:id/run` — a scan spends money, same as any other
  // research run, and `runResearch` is the capability that already means that.
  const canScan = me.capabilities.includes('runResearch');

  const load = useCallback(() => {
    setError(null);
    api
      .series(name)
      .then(setReport)
      .catch((err: unknown) => setError(describeError(err)));
  }, [name]);

  useEffect(load, [load]);

  if (error) return <main className="notice notice--bad">Couldn't load: {error}</main>;
  if (!report) return <main className="muted">Loading…</main>;

  const { completeness: c, ladder, unnumbered, holdings, ownedTwice } = report;

  // Peer holdings by series index — "In the Padhard Library" badges on gap rungs.
  // The enriched ladder carries these on gap entries (workId === null).
  const peersByIndex = new Map<number, Array<{ peerId: string; peerLabel: string; detailUrl: string | null; formats: string | null }>>();
  for (const entry of ladder) {
    if ((entry as any).peerHoldings) {
      peersByIndex.set(entry.index, (entry as any).peerHoldings);
    }
  }

  // The rungs, in order: everything we hold, plus everything reported missing,
  // plus the ones deliberately skipped.
  //
  // ⚠️ Built from `ladder` (held only), `gaps` and `skipped`, and NOT from every
  // ladder entry with a workId. A volume put on the wishlist gains a work row,
  // so the second version of this line drew it as owned the moment it was wished
  // for — the gap closed because you said you wanted it. Found in a browser;
  // nothing else would have caught it.
  //
  // ⚠️ `c.skipped` is a THIRD source and not a filter over `c.gaps`. The two
  // arrays are disjoint by construction in `@lc/core`, which is what keeps every
  // count there — and both chips on the series list — from seeing a skipped
  // rung. Reconstituting them here with a flag would put that rule in two
  // places.
  const rungs = [
    ...ladder
      .filter((v) => v.workId != null && !v.wanted)
      .map((v) => ({ index: v.index, entry: v, gap: null })),
    ...c.gaps.map((g) => ({ index: g.index, entry: null, gap: g })),
    ...c.skipped.map((g) => ({ index: g.index, entry: null, gap: g })),
  ].sort((a, b) => a.index - b.index);

  // The one answer every held rung gives, when they all give the same one. See
  // the header: this is what keeps a uniformly-ebook series from wearing the
  // same chip twenty-three times.
  const held = rungs.map((r) => r.entry).filter((e): e is SeriesLadderEntry => e != null);
  const uniformMedia = signatureShared(held);
  const checked = checkedLine(c);

  return (
    <main>
      <button className="back" onClick={onBack}>
        ← {backLabel}
      </button>

      <h2 className="page-title">{name}</h2>
      <p className="series-claim">{completenessSentence(c)}</p>
      <ByFormatHeadline c={c} />

      <Holdings
        holdings={holdings}
        uniform={uniformMedia}
        heldCount={held.length}
      />

      <AudioLink
        series={name}
        gaps={c.gaps}
        link={report.audioLink}
        canEdit={canEdit}
        onChanged={load}
      />

      {checked && (
        <p className="muted small">
          {checked}
          {/* The scan's own prose, for a person, never evidence for a gap — see
              `checkNote`'s header in `@lc/core`. */}
          {c.checkNote && ` ${c.checkNote}`}
        </p>
      )}

      <ScanControl series={name} configured={report.configured} canScan={canScan} onScanned={setReport} />

      <ol className="ladder">
        {rungs.map(({ index, entry, gap }) => (
          <li
            key={index}
            className={
              entry
                ? 'ladder__have'
                : gap?.skipped
                  ? 'ladder__gap ladder__gap--skipped'
                  : // A rung we own on audio is still a gap, but it must not
                    // wear the same red as one nobody in the house has.
                    //
                    // ⚠️ "not the hedge", matching `held()` in `@lc/core`. A rung
                    // the arithmetic has stopped counting as missing while the
                    // ladder still paints it red is the two disagreeing on
                    // screen, and this is the branch that would drift: migration
                    // 0110 added `'owner'`, and an equality test here would have
                    // silently kept every confirmed rung red.
                    gap?.audio != null && gap.audio.matchedVia !== 'fold'
                    ? 'ladder__gap ladder__gap--audio'
                    : `ladder__gap ladder__gap--${gap?.evidence}`
            }
          >
            <span className="ladder__no">{entry?.display ?? gap?.display ?? index}</span>
            {entry ? (
              <button className="ladder__book" onClick={() => entry.workId && onOpen(entry.workId)}>
                <Cover src={entry.coverUrl} title={entry.title ?? ''} size="row" />
                <span className="ladder__text">
                  <strong>{entry.title}</strong>
                  {entry.readState && entry.readState !== 'unread' && (
                    <span className="muted small"> · {entry.readState}</span>
                  )}
                  {/* Suppressed when every rung says the same thing; the summary
                      above has already said it once. See the header. */}
                  {!uniformMedia && <Media entry={entry} />}
                </span>
              </button>
            ) : (
              gap && (
                <MissingRung
                  gap={gap}
                  series={name}
                  canEdit={canEdit}
                  canSuggest={canSuggest}
                  onChanged={load}
                  onOpen={onOpen}
                  peerHoldings={peersByIndex.get(gap.index)}
                />
              )
            )}
          </li>
        ))}
      </ol>

      {rungs.length === 0 && (
        <p className="muted">No numbered volumes.</p>
      )}

      {ownedTwice.length > 0 && (
        <section className="panel">
          <h3>
            Owned more than once
            <span className="count"> {ownedTwice.length}</span>
          </h3>
          {/* ⚠️ **Copies, not editions**, since 2026-08-11. The old heading said
              "Bought more than once" over a rule that counted *printings of one
              medium*, and measured against production every book it named was a
              scan artifact. `copy` is the table that means "an object in this
              house".

              Still not an error to be cleaned up. A Target edition and a Barnes
              & Noble edition are two objects on the shelf, and the ladder above
              counts each of these once because it is one volume of the series. */}
          <ul className="plain">
            {ownedTwice.map((a) => (
              <OwnedTwiceRow key={a.workId} row={a} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      )}

      {unnumbered.length > 0 && (
        <section className="panel">
          <h3>Not numbered</h3>
          {/* CUT 2026-09-07 (grey-paragraph audit item 90): the heading says
              it. These are still real and still not an error — the six Blade
              Dance "Extra" side stories, the Divine Dungeon omnibus, both White
              Sand volumes — and they are still excluded from the gap arithmetic
              on purpose. */}
          <ul className="plain">
            {unnumbered.map((u) => (
              <li key={u.workId}>
                <button className="link" onClick={() => onOpen(u.workId)}>
                  {u.title}
                </button>
                {u.display && <span className="muted small"> · {u.display}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {canEdit && (
        <section className="panel">
          <h3>What else exists</h3>
          <div className="row-tight">
            <button onClick={() => setAdding(!adding)}>
              {adding ? 'Cancel' : 'Add a volume'}
            </button>
            <button onClick={() => setDeclaring(!declaring)}>
              {declaring ? 'Cancel' : c.knownTotal == null ? 'Set the length' : 'Change the length'}
            </button>
          </div>

          {adding && (
            <AddVolume
              series={name}
              onSaved={(r) => {
                setReport(r);
                setAdding(false);
              }}
            />
          )}
          {declaring && (
            <DeclareTotal
              series={name}
              current={c.knownTotal}
              currentSource={c.knownTotalSource}
              onSaved={(r) => {
                setReport(r);
                setDeclaring(false);
              }}
            />
          )}
        </section>
      )}
    </main>
  );
}

const NOT_IDENTIFIED = "Couldn't identify this series.";

/** The last check, in one line. Null when there is nothing worth saying. */
function checkedLine(c: SeriesCompleteness): string | null {
  // The claim under the title already names the length and its source.
  if (c.knownTotal != null) return null;
  if (c.checkOutcome === 'not_found') {
    return c.checkSource === 'claude_research' ? NOT_IDENTIFIED : null;
  }
  if (!c.checked) return 'Not checked yet.';
  const when = c.checkedAt ? ` ${c.checkedAt.slice(0, 10)}` : '';
  return c.highestKnown == null
    ? `Checked${when}. Nothing listed.`
    : `Checked${when}. Listed up to volume ${c.highestKnown}.`;
}

/* -- is it the same series? ------------------------------------------------- */

/**
 * The one question the two catalogs cannot answer between themselves, asked of
 * the only person who can — and the undo for the answer. Migration 0110.
 *
 * ## ⚠️ Why a person is being asked at all
 *
 * A rung reads *"possibly on audio"* when `series_matched_via` is `'fold'`: the
 * two catalogs' series names fold onto one key and **nothing else** connects
 * them. The grade that removes the hedge, `'work_match'`, needs one volume
 * present in *both* catalogs, matched by title and author, agreeing on its
 * number.
 *
 * ⚠️ **For the series that need it most that grade is unreachable, and not by
 * accident.** The entire purpose of `audiobook_series_holding` is the volumes the
 * two catalogs do *not* share, so a series with an empty overlap can never
 * corroborate itself. Measured 2026-08-12, both hedged series were exactly that:
 * this catalog holds *Arcane Pathfinder* 5 against audiobooks 1–4, and *Legion*
 * 1–2 against an audiobook 4. No number of `backfill:audiobooks` runs would have
 * moved either. The owner had checked both by hand and been right every time —
 * which is a source, and this is where it goes.
 *
 * ## ⚠️ What the button must NOT look like
 *
 * It says *"the same series"*, never *"I own these"*. The books' presence in the
 * house is not in question — `audiobook_series_holding` read it out of the
 * sibling catalog's curated `series`/`series_index_sort` columns. The only thing
 * in doubt is whether that catalog's series is this one, and asking the broader
 * question would collect an answer to something the person was not shown.
 *
 * Both spellings are on screen for the same reason: theirs in the line, ours as
 * the page title. An eyeball on the pair is the
 * whole of the evidence, so hiding either half would make the confirmation a
 * blind click — and *"Dark Healer"* / *"The Dark Healer"* in that catalog is the
 * standing proof that two spellings can be one series and two series can nearly
 * share a spelling.
 *
 * ⚠️ **One button per distinct audiobook spelling.** The rungs of one series can
 * carry more than one — the fold is what merged them — and the confirmation is
 * keyed on the exact string, so a single button would silently unhedge one
 * spelling's rungs and leave the other's. Ordinarily there is exactly one.
 */
function AudioLink({
  series,
  gaps,
  link,
  canEdit,
  onChanged,
}: {
  series: string;
  gaps: SeriesGap[];
  link: AudioSeriesLink | null;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Their spelling -> the rungs still hedged under it.
  const hedged = new Map<string, SeriesGap[]>();
  for (const g of gaps) {
    if (g.audio?.matchedVia !== 'fold') continue;
    const list = hedged.get(g.audio.audiobookSeries);
    if (list) list.push(g);
    else hedged.set(g.audio.audiobookSeries, [g]);
  }
  if (hedged.size === 0 && link == null) return null;

  function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    action()
      .then(() => onChanged())
      .catch((err: unknown) => setError(describeError(err)))
      .finally(() => setBusy(false));
  }

  return (
    <section className="panel">
      <h3>The audiobook catalog</h3>

      {[...hedged].map(([audiobookSeries, rungs]) => (
        <div key={audiobookSeries} className="stack">
          <p className="muted small">
            {rungs.length === 1 ? 'Volume' : 'Volumes'} {andList(rungs.map((r) => String(r.index)))} may
            be <strong>“{audiobookSeries}”</strong> on audio.
          </p>
          {canEdit && (
            <div className="row-tight">
              <button
                className="primary"
                disabled={busy}
                onClick={() => run(() => api.confirmAudioSeries(series, { audiobookSeries }))}
              >
                {busy ? '…' : 'Same series'}
              </button>
            </div>
          )}
        </div>
      ))}

      {link && (
        <div className="stack">
          <p className="muted small">
            Matched to <strong>“{link.audiobookSeries}”</strong> on audio.
            {link.note && ` ${link.note}`}
          </p>
          {canEdit && (
            <div className="row-tight">
              <button disabled={busy} onClick={() => run(() => api.unconfirmAudioSeries(series))}>
                {busy ? '…' : 'Take that back'}
              </button>
            </div>
          )}
        </div>
      )}

      {error && <p className="notice notice--bad">{error}</p>}
    </section>
  );
}

/* -- finding what is missing, by name --------------------------------------- */

/**
 * What one scan costs, on the button that spends it (owner order 2026-12-31).
 * The same figure the Worker's spending gate states: `SERIES_SCAN_CENTS_ESTIMATE`
 * in `@lc/research`, which this app cannot import. A test holds the two together.
 */
const SCAN_PRICE = '8¢';

/**
 * "Find missing books" — a Claude web-search pass over this one series,
 * written down as `series_volume`/`series_check` rows the ladder above already
 * knows how to render. See `apps/worker/src/lib/series-scan.ts` for the whole
 * argument; the short version is that this writes exactly the kind of row the
 * audiobook-catalog import already writes, just from a fourth source.
 *
 * ⚠️ No polling, no run table, no "already running" guard from the server —
 * `busy` disabling the button for the duration of the request is the whole
 * guard, the same one `AudioLink` and `MissingRung` already rely on for every
 * other write on this page. A double-click costs at most a duplicate scan, not
 * a duplicate anything written to the catalog: `upsertSeriesVolume` is an
 * upsert either way.
 */
function ScanControl({
  series,
  configured,
  canScan,
  onScanned,
}: {
  series: string;
  /** `false` means the Worker has no `ANTHROPIC_API_KEY` — told up front, not discovered by a failed click. */
  configured: boolean;
  canScan: boolean;
  onScanned: (report: SeriesReport) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SeriesScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canScan) return null;

  function scan() {
    setBusy(true);
    setError(null);
    setResult(null);
    api
      .scanSeries(series)
      .then((res) => {
        setResult(res);
        if (res.report) onScanned(res.report);
      })
      .catch((err: unknown) => setError(describeError(err)))
      .finally(() => setBusy(false));
  }

  return (
    <div className="stack">
      {configured ? (
        <div className="row-tight">
          <button disabled={busy} onClick={scan}>
            {busy ? 'Looking…' : `Find missing books · ${SCAN_PRICE}`}
          </button>
        </div>
      ) : (
        <p className="muted small">
          Scanning isn't set up. An admin must add the AI key.
        </p>
      )}
      {result && (
        <p className="muted small">
          {result.identified
            ? `Found ${result.volumesWritten} ${result.volumesWritten === 1 ? 'volume' : 'volumes'}.`
            : NOT_IDENTIFIED}
          {result.note && ` ${result.note}`}
        </p>
      )}
      {error && <p className="notice notice--bad small">{error}</p>}
    </div>
  );
}

/** "a", "a and b", "a, b and c" — no Oxford comma, matching the rest of the app. */
function andList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * "What would complete this series — in print, and in any format."
 *
 * ⚠️ Both numbers come straight from `gapsInPrint` / `gapsCountingAudio` in
 * `@lc/core`, on purpose: `completenessSentence` above already prints
 * `certainGaps` and `attestedGaps` split apart by *how sure* the app is,
 * which is the right split for deciding what to chase next. This line asks a
 * different question — *does owning it on audio already count?* — and the two
 * headers must not silently disagree about what "missing" means, so the
 * arithmetic is imported rather than re-added here.
 *
 * Suppressed once there is nothing left to complete, matching every other
 * zero-omission on this page. The two numbers are printed even when they are
 * EQUAL — that equality is itself the honest answer ("audio has not actually
 * confirmed anything for this series"), not a bug to hide.
 */
function ByFormatHeadline({ c }: { c: SeriesCompleteness }) {
  const inPrint = gapsInPrint(c);
  if (inPrint === 0) return null;
  const countingAudio = gapsCountingAudio(c);
  return (
    <p className="muted small">
      {inPrint} {inPrint === 1 ? 'gap' : 'gaps'} in print, {countingAudio} counting audio.
    </p>
  );
}

/**
 * What is on the shelf for this series, in one line.
 *
 * Counted in works rather than editions — see `SeriesHoldings` in `@lc/db`. A
 * zero is omitted rather than printed: "0 physical" invites the reader to work
 * out whether that is a fact or a gap in the data, and on this catalog it is
 * both at once.
 */
function Holdings({
  holdings: h,
  uniform,
  heldCount,
}: {
  holdings: SeriesHoldings;
  uniform: string | null;
  /**
   * ⚠️ How many works the `uniform` signature actually speaks for.
   *
   * It is NOT `h.works`. `uniform` is computed from the ladder rungs, which
   * exclude wishlist entries and works that sit off the number line, while
   * `h.works` counts the whole series. Saying "All 4" on the strength of three
   * agreeing rungs is how `/series/The Completionist Chronicles` came to read
   * "All 4 held as ebooks and on audio" while the series list said "3 on audio"
   * — the fourth being an off-ladder short story. Two screens, one truth,
   * different answers.
   */
  heldCount: number;
}) {
  if (h.works === 0) return null;

  const parts = [
    h.physical > 0 && `${h.physical} in print`,
    h.ebook > 0 && `${h.ebook} as ebooks`,
    h.audio > 0 && `${h.audio} on audio`,
  ].filter((p): p is string => Boolean(p));

  const everyRung = uniform && h.works > 1 && heldCount === h.works;
  if (!everyRung && parts.length === 0) return null;

  return (
    <p className="muted small">
      {/* When every rung is the same, this sentence is the only place the answer
          appears, so it has to be unambiguous rather than merely short. */}
      {everyRung
        ? `All ${h.works} held ${andList(uniform.split('+').map(mediumPhrase))}.`
        : `Held: ${parts.join(' · ')}.`}
    </p>
  );
}

/**
 * One volume we own several copies of.
 *
 * ⚠️ Lists the **copies**, not the printings, because the copies are what there
 * are two of. A copy that names its printing borrows that printing's format and
 * name — "Hardcover · Target exclusive" — and one that does not says where it is
 * instead, which is the fact a person on the landing needs. `copy.edition_id` is
 * nullable by design (migration 0001: "a copy can exist before its exact
 * printing is known"), so the un-named case is ordinary rather than broken.
 */
function OwnedTwiceRow({ row, onOpen }: { row: OwnedTwice; onOpen: (workId: number) => void }) {
  const editionById = new Map(row.editions.map((e) => [e.id, e]));

  return (
    <li>
      <button className="link" onClick={() => onOpen(row.workId)}>
        {row.title}
      </button>
      {row.display && <span className="muted small"> · {row.display}</span>}
      <span className="muted small"> · {row.copies.length} copies</span>
      <ul className="plain alt__editions">
        {row.copies.map((copy) => {
          const edition = copy.editionId === null ? undefined : editionById.get(copy.editionId);
          const facts = [
            copy.location,
            copy.vendor,
            copy.acquiredOn,
            copy.isSigned ? 'signed' : null,
            copy.editionNotes,
            copy.status === 'lent' ? 'lent out' : null,
          ].filter(Boolean);
          return (
            <li key={copy.id}>
              {edition ? (
                <>
                  <span className={`fmt fmt--${PHYSICAL.has(edition.format) ? 'physical' : 'ebook'}`}>
                    {formatLabel(edition.format)}
                  </span>{' '}
                  <EditionFacts edition={edition} />
                </>
              ) : (
                <span className="muted small">Printing not recorded</span>
              )}
              {facts.length > 0 && <span className="muted small"> · {facts.join(' · ')}</span>}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

/**
 * What tells one printing from another.
 *
 * ⚠️ `edition_name` first and unabbreviated. It is the whole reason these two
 * rows are not one row — "Target exclusive" against "Barnes & Noble edition" —
 * and a printing with nothing to distinguish it shows its format chip alone.
 */
function EditionFacts({ edition: e }: { edition: EditionRef }) {
  const facts = [e.editionName, e.publisher, e.publishedYear, e.isbn13].filter(Boolean);
  if (facts.length === 0) return null;
  return (
    <span className="muted small">
      {facts.join(' · ')}
    </span>
  );
}

/**
 * A rung we do not have, with its evidence and — when a source named it — a way
 * to put it on the wishlist without typing it out.
 */
function MissingRung({
  gap,
  series,
  canEdit,
  canSuggest,
  onChanged,
  onOpen,
  peerHoldings,
}: {
  gap: SeriesGap;
  series: string;
  canEdit: boolean;
  /** `suggestWishlist` — gates "Want it" alone; every other action here stays `canEdit`. */
  canSuggest: boolean;
  onChanged: () => void;
  onOpen: (workId: number) => void;
  peerHoldings?: Array<{ peerId: string; peerLabel: string; detailUrl: string | null; formats: string | null }>;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [skipping, setSkipping] = useState(false);

  /**
   * Put the missing volume on the wishlist.
   *
   * ⚠️ Asks `/api/works/match` first. `POST /api/works` deliberately does not
   * dedupe (migration 0001: `work_key` is not unique on purpose), so skipping
   * the check would let this mint a second row for a book already catalogued
   * under a slightly different title. The check is the same one the scanner
   * makes, for the same reason.
   */
  async function wishFor() {
    if (!gap.title || !gap.authors) return;
    setBusy(true);
    setNote(null);
    try {
      const { work } = await api.matchWork(gap.title, gap.authors);
      let workId = work?.id;
      if (!workId) {
        const created = await api.createWork({
          title: gap.title,
          authors: gap.authors,
          series,
          seriesIndexSort: gap.index,
          seriesIndexDisplay: gap.display ?? String(gap.index),
        });
        workId = created.work.id;
      }
      await api.createCopy({
        workId,
        status: 'wanted',
        notes: [`Missing from ${series}`, gapEvidenceLabel(gap)].filter(Boolean).join(' — '),
      });
      setNote(work ? 'Already catalogued; added to the wishlist.' : 'Added to the wishlist.');
      onChanged();
    } catch (err) {
      setNote(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  /** Skip it, or take the skip back. Both re-render the whole report. */
  function decide(run: () => Promise<unknown>) {
    setBusy(true);
    setNote(null);
    run()
      .then(() => onChanged())
      .catch((err: unknown) => setNote(describeError(err)))
      .finally(() => setBusy(false));
  }

  const audioNote = gapAudioLabel(gap);
  const source = gapEvidenceLabel(gap.wanted ? { ...gap, evidence: 'attested' } : gap);
  // Still missing either way: a wish is not a book, so both facts are shown.
  const why = [
    gapSkipLabel(gap) ?? (gap.wanted ? 'on the wishlist' : null),
    gap.skipped || (gap.wanted && !gap.source) ? null : source,
    gap.staleAt ? 'no longer listed' : null,
    gap.note,
    gap.skipped?.note,
  ].filter(Boolean);

  return (
    <div className="ladder__missing">
      <div className="ladder__text">
        {gap.wanted && gap.workId != null ? (
          <button className="link" onClick={() => onOpen(gap.workId!)}>
            <strong>{gap.title ?? `Volume ${gap.index}`}</strong>
            {gap.year && <span className="muted small"> ({gap.year})</span>}
          </button>
        ) : (
          <>
            <strong>{gap.title ?? 'Title unknown'}</strong>
            {gap.year && <span className="muted small"> ({gap.year})</span>}
          </>
        )}
        {/* The same `.fmt` badge an owned rung wears, so the strip reads the
            same way down the whole ladder — a gap rung just has nothing filled
            in beside it. */}
        <GapMedia gap={gap} />
        {/* Peer library badges — "In the Padhard Library" etc. */}
        {peerHoldings && peerHoldings.length > 0 && peerHoldings.map((ph) => (
          <span key={ph.peerId} className="fmt fmt--peer" title={ph.formats ? `Held as ${ph.formats}` : undefined}>
            {ph.detailUrl ? (
              <a href={ph.detailUrl} target="_blank" rel="noopener noreferrer" className="peer-link">
                📚 In {ph.peerLabel}
              </a>
            ) : (
              <>📚 In {ph.peerLabel}</>
            )}
          </span>
        ))}
        {/* ⚠️ The audio answer comes FIRST, before the evidence for the gap: it is
            the fact that changes what somebody does next. A confirmed one is the
            chip alone; only the guess needs words. */}
        {audioNote && <span className="muted small">{audioNote}</span>}
        {why.length > 0 && <span className="muted small">{why.join(' · ')}</span>}
      </div>
      {/* ⚠️ No "Want it" on a skipped rung, and no "Want it" on one we already
          own on audio without the reason being visible first — the button is
          the one action that costs money. A skipped rung offers only the undo. */}
      {canSuggest && !gap.skipped && !gap.wanted && gap.title && gap.authors && (
        <button className="chip" onClick={() => void wishFor()} disabled={busy}>
          {busy ? '…' : 'Want it'}
        </button>
      )}
      {canEdit && !gap.skipped && !skipping && (
        <button className="chip" onClick={() => setSkipping(true)} disabled={busy}>
          Never buying it
        </button>
      )}
      {canEdit && gap.skipped && (
        <button
          className="chip"
          disabled={busy}
          onClick={() => decide(() => api.unskipSeriesGap(series, gap.index))}
        >
          Put it back
        </button>
      )}
      {skipping && (
        <SkipReason
          busy={busy}
          onCancel={() => setSkipping(false)}
          onSave={(reason) =>
            decide(() =>
              api.skipSeriesGap(series, { indexSort: gap.index, reason }).then(() => {
                setSkipping(false);
              }),
            )
          }
        />
      )}
      {/* ⚠️ Only a hand-entered row can be withdrawn. An imported one is marked,
          never deleted (migration 0003): deleting it makes it reappear on the
          next import, and makes a row disappearing indistinguishable from the
          book having been bought. The server enforces this too. */}
      {canEdit && gap.source === 'manual' && gap.volumeId != null && (
        <button
          className="chip"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            api
              .deleteSeriesVolume(series, gap.volumeId!)
              .then(() => onChanged())
              .catch((err: unknown) => setNote(describeError(err)))
              .finally(() => setBusy(false));
          }}
        >
          Withdraw
        </button>
      )}
      {note && <span className="muted small">{note}</span>}
    </div>
  );
}

/**
 * Why this one is never being bought.
 *
 * ⚠️ Required, and the button stays dark until it is filled in — the same shape
 * `AddVolume` uses for its source. The job here is different, though: this is
 * not evidence, because a preference cannot be wrong. It is the answer to "why
 * is 11.5 greyed out" six months from now, and without it a skipped rung and a
 * misfiled one look identical. See migration 0100.
 */
function SkipReason({
  busy,
  onCancel,
  onSave,
}: {
  busy: boolean;
  onCancel: () => void;
  onSave: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 2;

  return (
    <div className="stack">
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why not?"
        aria-label="Why you are not buying it"
        autoFocus
      />
      <div className="row-tight">
        <button className="primary" disabled={busy || !valid} onClick={() => onSave(reason.trim())}>
          Skip it
        </button>
        <button onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Hand-enter a volume. Always stored `manual`; the server enforces that. */
function AddVolume({
  series,
  onSaved,
}: {
  series: string;
  onSaved: (r: SeriesReport) => void;
}) {
  const [index, setIndex] = useState('');
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const n = Number(index);
  const valid = index.trim() !== '' && Number.isFinite(n) && (note.trim() !== '' || sourceUrl.trim() !== '');

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.addSeriesVolume(series, {
          indexSort: n,
          title: title.trim() || null,
          authors: authors.trim() || null,
          source: 'manual',
          sourceUrl: sourceUrl.trim() || null,
          note: note.trim() || null,
        }),
      );
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <input
          value={index}
          onChange={(e) => setIndex(e.target.value)}
          placeholder="Volume number"
          inputMode="decimal"
          aria-label="Volume number"
        />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          aria-label="Title"
        />
      </div>
      <input
        value={authors}
        onChange={(e) => setAuthors(e.target.value)}
        placeholder="Author, as printed"
        aria-label="Author"
      />
      <input
        value={sourceUrl}
        onChange={(e) => setSourceUrl(e.target.value)}
        placeholder="Link"
        aria-label="Source link"
      />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="or a note"
        aria-label="How you know"
      />
      {/* CUT 2026-09-07 (grey-paragraph audit item 94): the field labels and
          the disabled button carry it. The RULE is untouched — `valid` is still
          the client's half of what the server enforces on a series total, and
          the button below still does not light up until there is evidence. */}
      {error && <p className="notice notice--bad small">{error}</p>}
      <button className="primary" onClick={() => void save()} disabled={busy || !valid}>
        Record it
      </button>
    </div>
  );
}

/** ⚠️ The only place a series length can be asserted. The server refuses it sourceless. */
function DeclareTotal({
  series,
  current,
  currentSource,
  onSaved,
}: {
  series: string;
  current: number | null;
  currentSource: string | null;
  onSaved: (r: SeriesReport) => void;
}) {
  const [total, setTotal] = useState(current == null ? '' : String(current));
  const [source, setSource] = useState(currentSource ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(clear = false) {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.setSeriesTotal(series, {
          knownTotal: clear ? null : Number(total),
          knownTotalSource: clear ? null : source.trim(),
        }),
      );
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const valid = Number.isInteger(Number(total)) && Number(total) > 0 && source.trim() !== '';

  return (
    <div className="stack">
      <div className="row">
        <input
          value={total}
          onChange={(e) => setTotal(e.target.value)}
          placeholder="How many books"
          inputMode="numeric"
          aria-label="How many books"
        />
        <input
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="Source"
          aria-label="Source"
        />
      </div>
      {error && <p className="notice notice--bad small">{error}</p>}
      <div className="row-tight">
        <button className="primary" onClick={() => void save()} disabled={busy || !valid}>
          Record it
        </button>
        {current != null && (
          <button onClick={() => void save(true)} disabled={busy}>
            Withdraw
          </button>
        )}
      </div>
    </div>
  );
}
