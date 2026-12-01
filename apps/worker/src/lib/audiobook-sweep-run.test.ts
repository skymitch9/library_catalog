/**
 * The audiobook sweep's guards — §6.2 plus the one phase 0 measured.
 *
 * ⚠️ **Every test here is about a run that must NOT write.** The sweep's stale
 * phase marks every holding it did not reproduce, so each of these is one step
 * away from a catalog telling the owner he does not own books that are in the
 * house — on both instances, with nobody watching. They are asserted on the
 * WRITE, not on the return value alone: a function that returns
 * `state: 'failed'` after having already batched is a function that failed
 * safely on paper only.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  AUDIOBOOK_CSV_URL,
  AUDIOBOOK_SWEEP_CRON,
  MASS_DRIFT_CAP_PERCENT,
  SHORT_READ_FLOOR_PERCENT,
  STALE_CAP_PERCENT,
  STALE_CAP_ROWS,
  associateWorkAfterAdd,
  audiobookSeriesMode,
  audiobookSweepMode,
  overStaleCap,
  runAudiobookSweep,
} from './audiobook-sweep-run.js';
import type { Env } from '../env.js';

// ---------------------------------------------------------------------------
// A fake catalog: one CSV, one D1
// ---------------------------------------------------------------------------

const HEADER =
  'title,series,series_index_display,series_index_sort,author,narrator,year,genre,' +
  'duration_hhmm,cover_href,companion_files,desc,library_work_id,library_formats,universe,series_gap';

function csv(rows: number): string {
  const lines = [HEADER];
  for (let i = 1; i <= rows; i += 1) {
    lines.push(
      `The Primal Hunter ${i},The Primal Hunter,${i},${i},Zogarth,Travis Baldree,2021,LitRPG,` +
        `12:00,covers/Zogarth/ph${i}.jpg,,A book,,,,`,
    );
  }
  return lines.join('\n');
}

interface FakeState {
  /** Every statement the fake was asked to run or batch. */
  written: string[];
  batches: number;
  runRows: { id: number; state: string; detail: unknown }[];
  works: { id: number; title: string; authors: string }[];
  /** The series every work carries. */
  seriesName: string;
  snapshot: { etag: string | null; rowCount: number } | null;
  /**
   * How many times the snapshot row was WRITTEN.
   *
   * ⚠️ Counted rather than inferred from the value: a replay rewrites the same
   * etag and the same row count, so comparing the object cannot tell a skipped
   * write from a redundant one — and the point of skipping it is `fetched_at`,
   * which the stored value here does not carry.
   */
  snapshotWrites: number;
  /** Rows the planner's stale phase compares against. */
  editions: { workId: number; audioKey: string; staleAt: string | null }[];
  rungs: { series: string; indexSort: number; staleAt: string | null }[];
  /** `plan.workCount` of the last successful full run, or null for none. */
  lastFullWorks: number | null;
  /** Makes `batch()` throw for a batch whose statements it returns true for. */
  failBatch: (sqls: string[]) => boolean;
  failSnapshotRead: boolean;
  failSnapshotSave: boolean;
  /** What happened, in order: the claims about sequence are asserted on this. */
  events: string[];
}

function fakeEnv(over: Partial<FakeState> = {}, envOver: Partial<Env> = {}) {
  const state: FakeState = {
    written: [],
    batches: 0,
    runRows: [],
    works: [{ id: 1, title: 'The Primal Hunter 1', authors: 'Zogarth' }],
    seriesName: 'The Primal Hunter',
    snapshot: null,
    snapshotWrites: 0,
    editions: [],
    rungs: [],
    lastFullWorks: null,
    failBatch: () => false,
    failSnapshotRead: false,
    failSnapshotSave: false,
    events: [],
    ...over,
  };

  const stmt = (sql: string) => {
    let binds: unknown[] = [];
    const api = {
      /** So `batch()` can say WHICH table a batched statement touched. */
      _sql: sql,
      bind(...args: unknown[]) {
        binds = args;
        return api;
      },
      async first() {
        if (/FROM audiobook_snapshot/.test(sql)) {
          if (state.failSnapshotRead) throw new Error('D1_ERROR: snapshot unreadable');
          return state.snapshot
            ? {
                etag: state.snapshot.etag,
                fetched_at: '2026-09-05 00:00:00',
                row_count: state.snapshot.rowCount,
              }
            : null;
        }
        if (/INSERT INTO audiobook_sweep_run/.test(sql)) {
          const id = state.runRows.length + 1;
          state.runRows.push({ id, state: 'running', detail: null });
          return { id };
        }
        if (/plan\.workCount/.test(sql)) {
          return state.lastFullWorks === null
            ? null
            : {
                trigger: 'cron',
                started_at: '2026-12-01 16:23:36',
                finished_at: '2026-12-01 16:23:37',
                state: 'shadow',
                works: state.lastFullWorks,
              };
        }
        return null;
      },
      async run() {
        if (/UPDATE audiobook_sweep_run/.test(sql)) {
          const row = state.runRows.find((r) => r.id === binds[2]);
          if (row) {
            row.state = String(binds[0]);
            row.detail = JSON.parse(String(binds[1]));
          }
          return { meta: { changes: 1 } };
        }
        if (/INSERT INTO audiobook_snapshot/.test(sql)) {
          if (state.failSnapshotSave) throw new Error('D1_ERROR: snapshot unwritable');
          state.events.push('snapshot');
          state.snapshot = { etag: binds[0] as string | null, rowCount: Number(binds[1]) };
          state.snapshotWrites += 1;
          return { meta: { changes: 1 } };
        }
        state.written.push(sql);
        return { meta: { changes: 1 } };
      },
      async all() {
        if (/FROM work ORDER BY id/.test(sql)) {
          return {
            results: state.works.map((w) => ({
              id: w.id,
              title: w.title,
              authors: w.authors,
              series: state.seriesName,
              series_index_sort: 1,
            })),
          };
        }
        if (/FROM audiobook_edition_holding/.test(sql)) {
          return {
            results: state.editions.map((e) => ({
              work_id: e.workId,
              audio_key: e.audioKey,
              matched_via: 'exact',
              stale_at: e.staleAt,
            })),
          };
        }
        if (/FROM audiobook_series_holding/.test(sql)) {
          return {
            results: state.rungs.map((r) => ({
              series: r.series,
              index_sort: r.indexSort,
              stale_at: r.staleAt,
            })),
          };
        }
        return { results: [] };
      },
    };
    return api;
  };

  const env = {
    AUDIOBOOK_SWEEP_MODE: 'enforce',
    // Both halves on, so a test that means one of them has to say so.
    AUDIOBOOK_SERIES_MODE: 'enforce',
    DB: {
      prepare: (sql: string) => stmt(sql),
      async batch(statements: unknown[]) {
        const sqls = statements.map((st) => String((st as { _sql?: string })._sql ?? ''));
        if (state.failBatch(sqls)) throw new Error('D1_ERROR: the batch failed');
        state.events.push(sqls.some((q) => /series_(volume|check)/.test(q)) ? 'series' : 'holdings');
        state.batches += 1;
        state.written.push(`BATCH(${statements.length})`);
        // ⚠️ The batched SQL is recorded too, because there are TWO halves now
        // and "nothing was written" has to be answerable per table.
        for (const st of statements) state.written.push(String((st as { _sql?: string })._sql ?? ''));
        return statements.map(() => ({ success: true }));
      },
    },
    ...envOver,
  } as unknown as Env;

  return { env, state };
}

/** Swap `fetch` for one canned answer, and put it back afterwards. */
const realFetch = globalThis.fetch;
function stubFetch(answer: () => Response | Promise<Response> | never) {
  globalThis.fetch = (async () => answer()) as typeof fetch;
}
afterEach(() => {
  globalThis.fetch = realFetch;
});

function csvResponse(body: string, init: ResponseInit = {}): Response {
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/csv', etag: '"abc"' },
    ...init,
  });
}

/** Did anything reach the holding tables? */
function wroteHoldings(state: FakeState): boolean {
  return state.batches > 0 || state.written.some((s) => /audiobook_(edition|series)_holding/.test(s));
}

/** Did anything reach `series_volume` / `series_check` — the OTHER half of a tick? */
function wroteSeriesVolumes(state: FakeState): boolean {
  return state.written.some((s) => /INSERT INTO series_(volume|check)/.test(s));
}

// ---------------------------------------------------------------------------

describe('the mode ladder fails CLOSED', () => {
  it('unset, blank, misspelt and unknown all resolve to off', () => {
    for (const raw of [undefined, '', '  ', 'shadowy', 'ENFORCED', 'on', 'true', 'yes']) {
      assert.equal(
        audiobookSweepMode({ AUDIOBOOK_SWEEP_MODE: raw }),
        'off',
        `"${raw}" must not switch a stale sweep on`,
      );
    }
  });

  it('reads the two live values, case- and space-insensitively', () => {
    assert.equal(audiobookSweepMode({ AUDIOBOOK_SWEEP_MODE: 'shadow' }), 'shadow');
    assert.equal(audiobookSweepMode({ AUDIOBOOK_SWEEP_MODE: ' Enforce ' }), 'enforce');
  });

  it('mode off costs nothing — no fetch, no run row, no write', async () => {
    let fetched = false;
    stubFetch(() => {
      fetched = true;
      return csvResponse(csv(10));
    });
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'off' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'skipped');
    assert.equal(result.detail, 'mode off');
    assert.equal(result.runId, null);
    assert.equal(fetched, false);
    assert.equal(wroteHoldings(state), false);
  });
});

describe('§6.2 guard 1 — zero rows is a failure, not an empty catalog', () => {
  it('a header-only body fails the run and writes nothing', async () => {
    stubFetch(() => csvResponse(HEADER));
    const { env, state } = fakeEnv();
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.equal(result.detail, 'empty snapshot');
    assert.equal(wroteHoldings(state), false);
    assert.equal(state.runRows[0]!.state, 'failed');
  });

  it('an empty body fails the same way', async () => {
    stubFetch(() => csvResponse(''));
    const { env, state } = fakeEnv();
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.equal(result.detail, 'empty snapshot');
    assert.equal(wroteHoldings(state), false);
  });

  it('🔴 the snapshot is NOT updated by a refused fetch', async () => {
    // The baseline-poisoning bug: a snapshot written from a broken read makes
    // the NEXT tick compare against the broken number, find no drift, and sail
    // through. Guard 2 would destroy itself on first use.
    stubFetch(() => csvResponse(HEADER));
    const { env, state } = fakeEnv({ snapshot: { etag: '"old"', rowCount: 1088 } });
    await runAudiobookSweep(env, { trigger: 'cron' });
    assert.deepEqual(state.snapshot, { etag: '"old"', rowCount: 1088 });
  });
});

describe('§6.2 guard 2 — mass drift', () => {
  it(`a drop of more than ${MASS_DRIFT_CAP_PERCENT}% fails with BOTH numbers`, async () => {
    stubFetch(() => csvResponse(csv(900)));
    const { env, state } = fakeEnv({ snapshot: { etag: '"old"', rowCount: 1000 } });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /^drift: 900 rows against 1000 last time/);
    assert.equal(wroteHoldings(state), false);
  });

  it('a drop INSIDE the cap is news, not a failure', async () => {
    // 990 of 1000 is 1% — a book removed from the sibling catalog, which is a
    // thing that happens and must not stop the sweep.
    stubFetch(() => csvResponse(csv(990)));
    const { env } = fakeEnv({ snapshot: { etag: '"old"', rowCount: 1000 } });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.notEqual(result.state, 'failed');
  });

  it('GROWTH is never drift', async () => {
    stubFetch(() => csvResponse(csv(50)));
    const { env } = fakeEnv({ snapshot: { etag: '"old"', rowCount: 10 } });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.notEqual(result.state, 'failed');
  });

  it('the first ever run has no baseline and is not refused for lacking one', async () => {
    stubFetch(() => csvResponse(csv(5)));
    const { env } = fakeEnv({ snapshot: null });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.notEqual(result.state, 'failed');
  });
});

describe('the fourth guard — a zero-WORKS read is a refused run', () => {
  it('reads zero works → failed: empty-read, nothing written', async () => {
    // Measured in phase 0: one `--remote` run returned 0 works and EXITED 0.
    // In a Worker the same empty read reaches the stale sweep with nothing to
    // reproduce — guard 1's disaster arriving through the other door.
    stubFetch(() => csvResponse(csv(50)));
    const { env, state } = fakeEnv({ works: [] });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.equal(result.detail, 'empty-read');
    assert.equal(wroteHoldings(state), false);
  });
});

describe('🔴 no run sends a conditional GET', () => {
  const runs: Array<[string, 'shadow' | 'enforce', Parameters<typeof runAudiobookSweep>[1]]> = [
    ['cron, enforce', 'enforce', { trigger: 'cron' }],
    ['cron, shadow', 'shadow', { trigger: 'cron' }],
    ['admin, enforce', 'enforce', { trigger: 'admin' }],
    ['admin dry run, enforce', 'enforce', { trigger: 'admin', dryRun: true }],
    ['on-add, enforce', 'enforce', { trigger: 'on-add', scope: { kind: 'works', ids: [1] } }],
    ['on-add, shadow', 'shadow', { trigger: 'on-add', scope: { kind: 'works', ids: [1] } }],
  ];
  for (const [what, mode, opts] of runs) {
    it(`${what}: an unchanged CSV is fetched whole, and planned`, async () => {
      const seen = conditionalOrigin(csv(20));
      const { env } = fakeEnv(
        { snapshot: { etag: '"abc"', rowCount: 20 } },
        { AUDIOBOOK_SWEEP_MODE: mode },
      );
      const result = await runAudiobookSweep(env, opts);
      assert.equal(new Headers(seen[0]).get('if-none-match'), null);
      assert.ok(result.plan, 'a run that planned nothing healed nothing');
      assert.equal(result.state, mode === 'enforce' && !opts.dryRun ? 'applied' : 'shadow');
    });
  }

  it('a 304 nobody asked for is a FAILURE, never a quiet skip', async () => {
    stubFetch(() => new Response(null, { status: 304 }));
    const { env, state } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 1088 } });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.equal(result.detail, 'origin answered 304');
    assert.equal(wroteHoldings(state), false);
  });

  it('a library-side edit is healed by the next tick, with the CSV unchanged', async () => {
    // What a conditional GET could not do: the CSV has not moved, OUR work has.
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv({
      snapshot: { etag: '"abc"', rowCount: 20 },
      works: [{ id: 1, title: 'The Primal Hunter 2', authors: 'Zogarth' }],
      editions: [{ workId: 1, audioKey: 'The Primal Hunter 1', staleAt: null }],
    });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'applied');
    assert.equal(result.plan?.editionStales, 1);
    assert.ok(result.plan!.editionUpserts >= 1);
    assert.equal(wroteHoldings(state), true);
  });

  it('the URL is the published CSV, never the index Worker', () => {
    // §3.1: the index has no narrator and no series_index_display, by POLICY.
    assert.equal(AUDIOBOOK_CSV_URL, 'https://audiobooks.heygabi.ai/catalog.csv');
  });
});

describe('it never rejects', () => {
  it('a non-2xx is a RECORDED failure, not a thrown exception', async () => {
    stubFetch(() => new Response('<html>origin down</html>', { status: 502 }));
    const { env, state } = fakeEnv();
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.equal(result.detail, 'origin answered 502');
    assert.equal(state.runRows[0]!.state, 'failed');
    assert.equal(wroteHoldings(state), false);
  });

  it('a fetch that throws is folded into the result', async () => {
    globalThis.fetch = (async () => {
      throw new Error('network is unreachable');
    }) as typeof fetch;
    const { env } = fakeEnv();
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /fetch failed: network is unreachable/);
  });

  it('🔴 a database that has gone away does not reject either', async () => {
    stubFetch(() => csvResponse(csv(10)));
    const env = {
      AUDIOBOOK_SWEEP_MODE: 'enforce',
      DB: {
        prepare() {
          throw new Error('D1_ERROR: no such table');
        },
        batch() {
          throw new Error('D1_ERROR');
        },
      },
    } as unknown as Env;
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'failed');
    assert.ok(result.detail);
  });

  it('every failure path settles rather than rejecting — swept together', async () => {
    // The guarantee `scheduled()` relies on, asserted as one property over all
    // four shapes of bad news rather than trusted per branch.
    const answers: Array<() => Response> = [
      () => csvResponse(HEADER),
      () => new Response(null, { status: 500 }),
      () => new Response(null, { status: 304 }),
      () => csvResponse(csv(3)),
    ];
    for (const answer of answers) {
      stubFetch(answer);
      const { env } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 1000 } });
      await assert.doesNotReject(() => runAudiobookSweep(env, { trigger: 'cron' }));
    }
  });
});

describe('shadow mode', () => {
  it('computes the whole plan and writes NOTHING', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'shadow');
    assert.equal(wroteHoldings(state), false);
    // The plan is RECORDED — that is what makes a shadow tick evidence for the
    // §8 phase-2 gate rather than a no-op.
    assert.ok(result.plan);
    assert.equal(result.plan!.audiobookCount, 20);
    assert.equal(result.plan!.workCount, 1);
    assert.ok(result.plan!.editionUpserts >= 1, 'the plan must have found the match');
    const recorded = state.runRows[0]!.detail as { plan: { editionUpserts: number } };
    assert.equal(recorded.plan.editionUpserts, result.plan!.editionUpserts);
  });

  it('a dryRun in ENFORCE mode also writes nothing', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const result = await runAudiobookSweep(env, { trigger: 'admin', dryRun: true });
    assert.equal(result.state, 'shadow');
    assert.match(result.detail ?? '', /dry run/);
    assert.equal(wroteHoldings(state), false);
  });

  it('⚠️ the recorded plan carries COUNTS, never a title or a narrator', async () => {
    // `detail_json` is read back by `/api/health`, which is unauthenticated on
    // purpose. A shape carrying edition titles would be one careless spread
    // away from publishing what the household listens to.
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    await runAudiobookSweep(env, { trigger: 'cron' });
    const json = JSON.stringify(state.runRows[0]!.detail);
    assert.ok(!/Travis Baldree/.test(json), 'a narrator reached the run row');
    assert.ok(!/The Primal Hunter 1/.test(json), 'an edition title reached the run row');
  });
});

describe('enforce mode', () => {
  it('applies the holdings plan in ONE batch', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'applied');
    // ⚠️ TWO batches since 2026-09-05, and deliberately so: the holdings and
    // the series volumes are one TICK but not one fate, so a `series_volume`
    // failure cannot roll back holdings that landed correctly.
    assert.deepEqual(state.events, ['holdings', 'snapshot', 'series']);
    assert.equal(state.batches, 2);
    assert.ok((result.written?.statements ?? 0) > 0);
  });
});

describe('the OTHER half of the tick — series_volume / series_check', () => {
  it('shadow plans it and writes NOTHING', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });

    assert.equal(result.state, 'shadow');
    assert.equal(wroteSeriesVolumes(state), false);
    assert.ok(result.seriesVolumes?.planned, 'the plan must be recorded, or shadow is a no-op');
    assert.equal(result.seriesVolumes?.written, null);
    // One series in the fake catalog, 20 numbered rows under it.
    assert.equal(result.seriesVolumes?.planned?.seriesCount, 1);
    assert.equal(result.seriesVolumes?.planned?.found, 1);
    assert.equal(result.seriesVolumes?.planned?.volumeUpserts, 20);
    assert.equal(result.seriesVolumes?.planned?.checkUpserts, 1);
    assert.equal(result.seriesVolumes?.planned?.statements, 21);
  });

  it('the counts land in the run row under `seriesVolumes`', async () => {
    // That sub-object IS the shadow evidence — `/api/health` reads it back, and
    // a plan computed and not recorded proves nothing about the flip gate.
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    await runAudiobookSweep(env, { trigger: 'cron' });
    const recorded = state.runRows[0]!.detail as {
      seriesVolumes: { planned: { volumeUpserts: number } | null };
    };
    assert.equal(recorded.seriesVolumes.planned?.volumeUpserts, 20);
  });

  it('⚠️ the recorded counts carry NO series name and no volume title', async () => {
    // `detail_json` is read back by an unauthenticated route.
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    await runAudiobookSweep(env, { trigger: 'cron' });
    const json = JSON.stringify(
      (state.runRows[0]!.detail as { seriesVolumes: unknown }).seriesVolumes,
    );
    assert.ok(!/Primal Hunter/.test(json), 'a series name reached the run row');
  });

  it('enforce writes it, in its own batch', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'applied');
    assert.equal(wroteSeriesVolumes(state), true);
    assert.equal(result.seriesVolumes?.written, 21);
  });

  it('a dryRun in ENFORCE mode writes neither half', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const result = await runAudiobookSweep(env, { trigger: 'admin', dryRun: true });
    assert.equal(wroteSeriesVolumes(state), false);
    assert.equal(result.seriesVolumes?.written, null);
    assert.ok(result.seriesVolumes?.planned);
  });

  it('🔴 guard 3 — a SCOPED run plans none of it', async () => {
    // A `series_check` row is a per-series claim that a source was consulted,
    // and a run that looked at one book has consulted nothing about the rest of
    // the catalogue. The cron owns this half.
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const result = await runAudiobookSweep(env, {
      trigger: 'on-add',
      scope: { kind: 'works', ids: [1] },
    });
    assert.equal(result.seriesVolumes?.planned, null);
    assert.match(result.seriesVolumes?.detail ?? '', /scoped run/);
    assert.equal(wroteSeriesVolumes(state), false);
  });

  it('guards 1, 2 and 4 cover it too — a refused tick plans nothing', async () => {
    // Inherited rather than re-implemented: this half is planned downstream of
    // all three, so each refusal returns before it is ever reached.
    const refusals: Array<[string, () => Response, Partial<FakeState>]> = [
      ['empty snapshot', () => csvResponse(HEADER), {}],
      ['drift', () => csvResponse(csv(900)), { snapshot: { etag: '"old"', rowCount: 1000 } }],
      ['empty-read', () => csvResponse(csv(50)), { works: [] }],
    ];
    for (const [what, answer, over] of refusals) {
      stubFetch(answer);
      const { env, state } = fakeEnv(over, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
      const result = await runAudiobookSweep(env, { trigger: 'cron' });
      assert.equal(result.state, 'failed', what);
      assert.equal(result.seriesVolumes, null, `${what} planned a series-volume write`);
      assert.equal(wroteSeriesVolumes(state), false, what);
    }
  });

  it('mode off never reaches it at all', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'off' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.seriesVolumes, null);
    assert.equal(wroteSeriesVolumes(state), false);
  });

  it('a failed series batch is recorded and leaves the holdings alone', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({ failBatch: (q) => q.some((x) => /series_volume/.test(x)) });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'applied');
    assert.ok(result.written);
    assert.equal(result.seriesVolumes?.written, 0);
    assert.match(result.seriesVolumes?.detail ?? '', /^series volumes failed: /);
    assert.ok(result.seriesVolumes?.planned, 'the counts of what it meant to write stay readable');
    // The holdings landed, so their baseline moves with them.
    assert.deepEqual(state.events, ['holdings', 'snapshot']);
  });
});

describe('🔴 AUDIOBOOK_SERIES_MODE: the series half on its own switch', () => {
  it('fails closed, and is capped by the sweep', () => {
    const at = (sweep: string | undefined, series: string | undefined) =>
      audiobookSeriesMode({ AUDIOBOOK_SWEEP_MODE: sweep, AUDIOBOOK_SERIES_MODE: series });
    for (const raw of [undefined, '', ' ', 'on', 'true', 'ENFORCED', 'shadowy']) {
      assert.equal(at('enforce', raw), 'off', `"${raw}" must not switch it on`);
    }
    assert.equal(at('enforce', ' Enforce '), 'enforce');
    assert.equal(at('enforce', 'shadow'), 'shadow');
    assert.equal(at('shadow', 'enforce'), 'shadow');
    assert.equal(at('shadow', 'shadow'), 'shadow');
    assert.equal(at('shadow', 'off'), 'off');
    assert.equal(at('off', 'enforce'), 'off');
    assert.equal(at(undefined, 'enforce'), 'off');
  });

  const run = async (
    sweep: string,
    series: string | undefined,
    over: Partial<FakeState> = {},
    opts: Parameters<typeof runAudiobookSweep>[1] = { trigger: 'cron' },
  ) => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv(over, {
      AUDIOBOOK_SWEEP_MODE: sweep,
      ...(series === undefined ? {} : { AUDIOBOOK_SERIES_MODE: series }),
    } as Partial<Env>);
    if (series === undefined) delete (env as { AUDIOBOOK_SERIES_MODE?: string }).AUDIOBOOK_SERIES_MODE;
    return { result: await runAudiobookSweep(env, opts), state };
  };

  it('sweep enforced, series shadow: the holdings are written, the series half only recorded', async () => {
    // The state the flip leaves behind: nothing new is written.
    const { result, state } = await run('enforce', 'shadow');
    assert.equal(result.state, 'applied');
    assert.equal(wroteHoldings(state), true);
    assert.equal(wroteSeriesVolumes(state), false);
    assert.equal(result.seriesVolumes?.planned?.statements, 21);
    assert.equal(result.seriesVolumes?.written, null);
    const recorded = state.runRows[0]!.detail as { seriesMode: string };
    assert.equal(recorded.seriesMode, 'shadow');
  });

  for (const series of ['off', undefined, 'typo']) {
    it(`series "${series}": not planned, not read, and it says so`, async () => {
      const { result, state } = await run('enforce', series);
      assert.equal(result.state, 'applied');
      assert.equal(wroteSeriesVolumes(state), false);
      assert.deepEqual(result.seriesVolumes, {
        planned: null,
        written: null,
        detail: 'series mode off',
      });
    });
  }

  it('sweep shadow, series enforce: a shadow tick writes NOTHING', async () => {
    const { result, state } = await run('shadow', 'enforce');
    assert.equal(result.state, 'shadow');
    assert.equal(wroteSeriesVolumes(state), false);
    assert.ok(result.seriesVolumes?.planned);
  });

  it('🔴 the holdings half is identical under every value — success, in-sync, refusal, failure', async () => {
    const cases: Array<[string, Partial<FakeState>, string]> = [
      ['applied', {}, 'applied'],
      // A work that matches nothing and whose series has no audio: no holding to
      // write. The state used to depend on whether the OTHER half had work.
      ['in-sync', { works: [{ id: 1, title: 'Nothing Like It', authors: 'Nobody' }] }, 'in-sync'],
      ['refused', { works: [] }, 'failed'],
      ['batch failed', { failBatch: (q) => q.some((x) => /edition_holding/.test(x)) }, 'failed'],
    ];
    for (const [what, over, state] of cases) {
      const seen: unknown[] = [];
      for (const series of ['off', 'shadow', 'enforce', undefined]) {
        const r = await run('enforce', series, {
          ...over,
          ...(what === 'in-sync' ? { seriesName: 'Unheard Of' } : {}),
        });
        assert.equal(r.result.state, state, `${what} under ${series}`);
        seen.push({
          state: r.result.state,
          detail: r.result.detail,
          plan: r.result.plan,
          written: r.result.written,
          snapshot: r.state.snapshot,
          holdings: r.state.written.filter((q) => /audiobook_(edition|series)_holding/.test(q)),
        });
      }
      for (const other of seen.slice(1)) assert.deepEqual(other, seen[0], what);
    }
  });
});

describe('the on-add hook — §4.2 and the §4.4 bulk guard', () => {
  /** Just enough of a Hono context to register a promise. */
  function ctxOver(env: Env) {
    const registered: Promise<unknown>[] = [];
    return {
      c: { env, executionCtx: { waitUntil: (p: Promise<unknown>) => void registered.push(p) } },
      registered,
    };
  }

  it("🔴 `'defer'` registers NOTHING — no fetch, no run row, no index build", async () => {
    // §4.4: one hook per row against a thousand-book import is a thousand index
    // builds and a thousand 1.4 MB fetches, for an audiobook row set that is
    // identical for every work in the run.
    let fetched = false;
    stubFetch(() => {
      fetched = true;
      return csvResponse(csv(20));
    });
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'enforce' });
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 42, 'defer');
    assert.equal(registered.length, 0);
    assert.equal(fetched, false);
    assert.equal(state.runRows.length, 0);
  });

  it("`'per-work'` registers exactly one background task", async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 1, 'per-work');
    assert.equal(registered.length, 1);
    await Promise.all(registered);
  });

  it('the run it starts is trigger `on-add` and STALES NOTHING', async () => {
    // §6.2 guard 3 as it reaches this layer: a run that looked at one book has
    // no standing to say another book's row is gone. The type-level half is
    // pinned in `packages/core/test/audiobook-sweep-scope.test.ts`; this is the
    // half that proves the hook actually passes the scoped shape.
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 1, 'per-work');
    await Promise.all(registered);

    assert.equal(state.runRows.length, 1);
    const recorded = state.runRows[0]!.detail as {
      trigger: string;
      scope: string;
      plan: { editionStales: number; rungStales: number };
    };
    assert.equal(recorded.trigger, 'on-add');
    assert.equal(recorded.scope, 'works');
    assert.equal(recorded.plan.editionStales, 0);
    assert.equal(recorded.plan.rungStales, 0);
  });

  it('⚠️ in SHADOW it records what it would do, and writes nothing', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({}, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 1, 'per-work');
    await Promise.all(registered);
    assert.equal(state.runRows[0]!.state, 'shadow');
    assert.equal(wroteHoldings(state), false);
  });

  it('🔴 in ENFORCE, with the CSV unchanged, it associates the book at once', async () => {
    // The owner's "it didn't associate right away": every on-add run before
    // 2026-12-01 was answered 304 and planned nothing.
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 20 } });
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 1, 'per-work');
    await Promise.all(registered);
    assert.equal(state.runRows[0]!.state, 'applied');
    assert.equal(wroteHoldings(state), true);
  });

  it('🔴 whatever goes wrong, the registered promise settles and the add is untouched', async () => {
    const worlds: Array<() => void> = [
      () => {
        globalThis.fetch = (async () => {
          throw new Error('network is unreachable');
        }) as typeof fetch;
      },
      () => stubFetch(() => new Response('x', { status: 500 })),
      () => stubFetch(() => csvResponse('<html>')),
      () => stubFetch(() => csvResponse(csv(20))),
    ];
    for (const world of worlds) {
      world();
      const { env } = fakeEnv({ failBatch: () => true });
      const { c, registered } = ctxOver(env);
      assert.doesNotThrow(() => associateWorkAfterAdd(c, 1, 'per-work'));
      await assert.doesNotReject(() => Promise.all(registered));
    }
  });

  it('it never makes the add wait: the call returns before anything was fetched', async () => {
    let answered = false;
    globalThis.fetch = (async () => {
      await new Promise((r) => setTimeout(r, 5));
      answered = true;
      return csvResponse(csv(20));
    }) as typeof fetch;
    const { env } = fakeEnv();
    const { c, registered } = ctxOver(env);
    associateWorkAfterAdd(c, 1, 'per-work');
    assert.equal(answered, false);
    await Promise.all(registered);
    assert.equal(answered, true);
  });

  it('a waitUntil that throws is caught — the book is already added', async () => {
    stubFetch(() => csvResponse(csv(20)));
    const { env } = fakeEnv();
    let work: Promise<unknown> = Promise.resolve();
    const c = {
      env,
      executionCtx: {
        waitUntil(p: Promise<unknown>) {
          work = p;
          throw new Error('the context is gone');
        },
      },
    };
    assert.doesNotThrow(() => associateWorkAfterAdd(c, 1, 'per-work'));
    await work;
  });

  it('a missing execution context is a skipped hook, never a thrown add', async () => {
    // An add that failed because an audiobook lookup failed would be a strictly
    // worse app. The hook is allowed to do nothing; it is never allowed to
    // throw into somebody's book-add.
    const { env } = fakeEnv();
    const c = {
      env,
      get executionCtx(): { waitUntil(p: Promise<unknown>): void } {
        throw new Error('no execution context');
      },
    };
    assert.doesNotThrow(() => associateWorkAfterAdd(c, 1, 'per-work'));
  });
});

describe('the cron string', () => {
  it('is minute 23 and four-hourly — neither :00 nor the details sweep’s :07', () => {
    assert.equal(AUDIOBOOK_SWEEP_CRON, '23 */4 * * *');
  });
});

// ---------------------------------------------------------------------------
// 🔴 Shadow fetches unconditionally — 2026-09-06
// ---------------------------------------------------------------------------
//
// Shadow mode's entire purpose is evidence, and for a day it produced none: the
// `304` return is upstream of the parse, the D1 read and BOTH planners, so a
// quiet input meant a quiet record. Measured on both instances: 3 run rows, 1
// with a plan, 0 with `seriesVolumes`.
//
// ⚠️ Every test here is about what is FETCHED. Not one of them relaxes what may
// be WRITTEN — the shadow assertions above still own that, and the `enforce`
// cases below (rewritten 2026-12-01) prove it plans over a quiet CSV as well.

/** Answer 304 to a conditional GET and 200 to an unconditional one, like an origin would. */
function conditionalOrigin(body: string, etag = '"abc"') {
  const seen: (Record<string, string> | undefined)[] = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const headers = init?.headers as Record<string, string> | undefined;
    seen.push(headers);
    if (headers && headers['If-None-Match'] === etag) return new Response(null, { status: 304 });
    return new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/csv', etag },
    });
  }) as typeof fetch;
  return seen;
}

describe('🔴 a quiet CSV must not silence SHADOW', () => {
  it('a full-scope shadow tick sends no If-None-Match and computes BOTH halves', async () => {
    // The bug, stated as its fix: the same snapshot etag that produced
    // `skipped`/`unchanged` for a day now produces a plan.
    const seen = conditionalOrigin(csv(20));
    const { env, state } = fakeEnv(
      { snapshot: { etag: '"abc"', rowCount: 20 } },
      { AUDIOBOOK_SWEEP_MODE: 'shadow' },
    );
    const result = await runAudiobookSweep(env, { trigger: 'cron' });

    assert.equal(new Headers(seen[0]).get('if-none-match'), null);
    assert.equal(result.state, 'shadow');
    assert.ok(result.plan, 'the holdings half must have planned');
    assert.ok(result.seriesVolumes?.planned, 'and so must the series-volume half');
    // Still writes nothing. The change is to the fetch, never to the mode.
    assert.equal(wroteHoldings(state), false);
    assert.equal(wroteSeriesVolumes(state), false);
  });

  it('an unchanged body is marked `unchanged-replayed` — evidence, but not NEWS', async () => {
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv(
      { snapshot: { etag: '"abc"', rowCount: 20 } },
      { AUDIOBOOK_SWEEP_MODE: 'shadow' },
    );
    const result = await runAudiobookSweep(env, { trigger: 'cron' });

    assert.match(result.detail ?? '', /unchanged-replayed/);
    assert.ok(result.plan, 'a replay still computes the whole plan');
    // The marker reaches the run row, which is where a reader counting toward
    // the gate actually looks.
    const recorded = state.runRows[0]!.detail as { detail: string };
    assert.match(recorded.detail, /unchanged-replayed/);
  });

  it('⚠️ a replay does NOT re-stamp the snapshot — `snapshotAgeHours` must stay honest', async () => {
    // Re-stamping `fetched_at` every four hours with a body we already had would
    // peg the age near zero forever and destroy the one signal that says the
    // sibling pipeline has stopped publishing.
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv(
      { snapshot: { etag: '"abc"', rowCount: 20 } },
      { AUDIOBOOK_SWEEP_MODE: 'shadow' },
    );
    await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(state.snapshotWrites, 0);
  });

  it('a CHANGED body under shadow is an ordinary tick — no marker, snapshot rewritten', async () => {
    // The lie in the other direction: a forced fetch that brought back something
    // new must not be filed as a replay.
    conditionalOrigin(csv(25), '"new"');
    const { env, state } = fakeEnv(
      { snapshot: { etag: '"abc"', rowCount: 20 } },
      { AUDIOBOOK_SWEEP_MODE: 'shadow' },
    );
    const result = await runAudiobookSweep(env, { trigger: 'cron' });

    assert.equal(result.detail, 'shadow — nothing written');
    assert.equal(state.snapshotWrites, 1);
    assert.deepEqual(state.snapshot, { etag: '"new"', rowCount: 25 });
  });

  it('the FIRST ever shadow tick has no stored etag and is not a replay', async () => {
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv({ snapshot: null }, { AUDIOBOOK_SWEEP_MODE: 'shadow' });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.detail, 'shadow — nothing written');
    assert.equal(state.snapshotWrites, 1);
  });

  it('🔴 ENFORCE plans and writes over an unchanged body too, and does not re-stamp', async () => {
    const seen = conditionalOrigin(csv(20));
    const { env, state } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 20 } });
    const result = await runAudiobookSweep(env, { trigger: 'cron' });

    assert.equal(new Headers(seen[0]).get('if-none-match'), null);
    assert.equal(result.state, 'applied');
    assert.equal(wroteHoldings(state), true);
    // The etag is information now: the same body is still a replay.
    assert.equal(state.snapshotWrites, 0);
  });

  it('⚠️ a SCOPED on-add run plans its book, and only its book', async () => {
    conditionalOrigin(csv(20));
    const { env } = fakeEnv(
      {
        snapshot: { etag: '"abc"', rowCount: 20 },
        works: [
          { id: 1, title: 'The Primal Hunter 1', authors: 'Zogarth' },
          { id: 2, title: 'The Primal Hunter 2', authors: 'Zogarth' },
        ],
      },
      { AUDIOBOOK_SWEEP_MODE: 'shadow' },
    );
    const result = await runAudiobookSweep(env, {
      trigger: 'on-add',
      scope: { kind: 'works', ids: [1] },
    });
    assert.equal(result.state, 'shadow');
    assert.equal(result.plan?.editionUpserts, 1);
    assert.equal(result.plan?.editionStales, 0);
  });
});

describe('`force` — accepted, and without effect', () => {
  for (const force of [true, false]) {
    it(`force: ${force} — a dry run returns a plan and writes nothing`, async () => {
      conditionalOrigin(csv(20));
      const { env, state } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 20 } });
      const result = await runAudiobookSweep(env, { trigger: 'admin', dryRun: true, force });
      assert.equal(result.state, 'shadow');
      assert.ok(result.plan);
      assert.ok(result.seriesVolumes?.planned);
      assert.match(result.detail ?? '', /dry run/);
      assert.match(result.detail ?? '', /unchanged-replayed/);
      assert.equal(wroteHoldings(state), false);
      assert.equal(wroteSeriesVolumes(state), false);
    });
  }

  it('⚠️ force alone does NOT make a run a rehearsal — the mode still decides', async () => {
    conditionalOrigin(csv(20));
    const { env, state } = fakeEnv({ snapshot: { etag: '"abc"', rowCount: 20 } });
    const result = await runAudiobookSweep(env, { trigger: 'admin', force: true });
    assert.equal(result.state, 'applied');
    assert.equal(wroteHoldings(state), true);
  });
});

// ---------------------------------------------------------------------------
// The snapshot: only a full run that succeeded
// ---------------------------------------------------------------------------

describe('🔴 the snapshot row belongs to a successful FULL run', () => {
  const OLD = { etag: '"old"', rowCount: 20 };
  const NEW = { etag: '"abc"', rowCount: 21 };
  const after = async (
    over: Partial<FakeState>,
    mode: string,
    opts: Parameters<typeof runAudiobookSweep>[1],
  ) => {
    stubFetch(() => csvResponse(csv(21)));
    const { env, state } = fakeEnv({ snapshot: { ...OLD }, ...over }, { AUDIOBOOK_SWEEP_MODE: mode });
    const result = await runAudiobookSweep(env, opts);
    return { result, snapshot: state.snapshot, state };
  };

  it('enforce, cron: saved, and only after the holdings landed', async () => {
    const r = await after({}, 'enforce', { trigger: 'cron' });
    assert.deepEqual(r.snapshot, NEW);
    assert.ok(r.state.events.indexOf('holdings') < r.state.events.indexOf('snapshot'));
  });
  it('enforce, admin: saved', async () => {
    assert.deepEqual((await after({}, 'enforce', { trigger: 'admin' })).snapshot, NEW);
  });
  it('enforce, in sync: a successful full run with nothing to write saves it too', async () => {
    const r = await after(
      { works: [{ id: 1, title: 'Nothing Like It', authors: 'Nobody' }], seriesName: 'Unheard Of' },
      'enforce',
      { trigger: 'cron' },
    );
    assert.equal(r.result.state, 'in-sync');
    assert.deepEqual(r.snapshot, NEW);
  });
  it('shadow, cron: saved after a full plan', async () => {
    assert.deepEqual((await after({}, 'shadow', { trigger: 'cron' })).snapshot, NEW);
  });

  for (const mode of ['enforce', 'shadow']) {
    it(`${mode}, on-add: NOT saved`, async () => {
      const r = await after({}, mode, { trigger: 'on-add', scope: { kind: 'works', ids: [1] } });
      assert.notEqual(r.result.state, 'failed');
      assert.deepEqual(r.snapshot, OLD);
    });
    it(`${mode}, dry run: NOT saved`, async () => {
      const r = await after({}, mode, { trigger: 'admin', dryRun: true });
      assert.equal(r.result.state, 'shadow');
      assert.deepEqual(r.snapshot, OLD);
    });
  }

  it('a tick whose batch failed: NOT saved, nothing written, and the series half is not reached', async () => {
    const r = await after({ failBatch: () => true }, 'enforce', { trigger: 'cron' });
    assert.equal(r.result.state, 'failed');
    assert.match(r.result.detail ?? '', /the batch failed/);
    assert.deepEqual(r.snapshot, OLD);
    assert.deepEqual(r.state.events, []);
    assert.equal(r.result.seriesVolumes, null);
  });

  it('a save that fails is said out loud, and the applied holdings stay applied', async () => {
    const r = await after({ failSnapshotSave: true }, 'enforce', { trigger: 'cron' });
    assert.equal(r.result.state, 'applied');
    assert.match(r.result.detail ?? '', /snapshot not saved: .*unwritable/);
  });

  it('⚠️ a baseline that cannot be READ fails the tick — it is not "no baseline"', async () => {
    // Swallowed, it would switch the drift guard off for that tick.
    const r = await after({ failSnapshotRead: true }, 'enforce', { trigger: 'cron' });
    assert.equal(r.result.state, 'failed');
    assert.equal(wroteHoldings(r.state), false);
  });

  it('the run row says whether it was a rehearsal', async () => {
    for (const dryRun of [true, false]) {
      const r = await after({}, 'enforce', { trigger: 'admin', dryRun });
      assert.equal((r.state.runRows[0]!.detail as { dryRun: boolean }).dryRun, dryRun);
    }
  });
});

// ---------------------------------------------------------------------------
// The guards of 2026-12-01
// ---------------------------------------------------------------------------

describe('🔴 guard 5 — a header without a column the sweep reads', () => {
  const COLUMNS = [
    'title', 'series', 'series_index_display', 'series_index_sort', 'author',
    'narrator', 'cover_href',
  ];
  it('year, genre and desc may go: the tick runs and plans every row', async () => {
    const names = HEADER.split(',').map((h) => (['year', 'genre', 'desc'].includes(h) ? `${h}_x` : h));
    stubFetch(() => csvResponse(csv(50).replace(HEADER, names.join(','))));
    const { env } = fakeEnv();
    const result = await runAudiobookSweep(env, { trigger: 'cron' });
    assert.equal(result.state, 'applied');
    assert.ok(result.plan, 'planned');
  });

  for (const column of COLUMNS) {
    it(`"${column}" renamed, every row present: failed: header, nothing written`, async () => {
      const names = HEADER.split(',').map((h) => (h === column ? `${h}_x` : h));
      stubFetch(() => csvResponse(csv(50).replace(HEADER, names.join(','))));
      const { env, state } = fakeEnv({ snapshot: { etag: '"old"', rowCount: 50 } });
      const result = await runAudiobookSweep(env, { trigger: 'cron' });
      assert.equal(result.state, 'failed');
      assert.match(result.detail ?? '', new RegExp(`^header: .* no column ${column}\\.`));
      assert.equal(result.plan, null, 'refused before planning');
      assert.equal(wroteHoldings(state), false);
      assert.equal(state.snapshotWrites, 0);
    });
  }

  it('a column nobody reads may come and go', async () => {
    const names = HEADER.split(',').map((h) => (h === 'universe' ? 'galaxy' : h));
    stubFetch(() => csvResponse(csv(50).replace(HEADER, names.join(','))));
    const { env } = fakeEnv();
    assert.equal((await runAudiobookSweep(env, { trigger: 'cron' })).state, 'applied');
  });

  it('an error page served with a 200 is `header`, on an on-add run as well', async () => {
    stubFetch(() => csvResponse('<html><body>error</body></html>\n<p>,</p>'));
    const { env, state } = fakeEnv();
    const result = await runAudiobookSweep(env, {
      trigger: 'on-add',
      scope: { kind: 'works', ids: [1] },
    });
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /^header: /);
    assert.equal(wroteHoldings(state), false);
  });
});

describe('🔴 guard 6 — a short works read', () => {
  const works = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `Book ${i + 1}`, authors: 'A' }));
  const at = async (
    read: number,
    last: number | null,
    opts: Parameters<typeof runAudiobookSweep>[1] = { trigger: 'cron' },
    over: Partial<FakeState> = {},
  ) => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv({ works: works(read), lastFullWorks: last, ...over });
    return { result: await runAudiobookSweep(env, opts), state };
  };

  it('the floor is 95%', () => assert.equal(SHORT_READ_FLOOR_PERCENT, 95));

  it('94 of 100 is refused with both numbers, and says what to do', async () => {
    const { result, state } = await at(94, 100);
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /^short-read: 94 works against 100 last time/);
    assert.match(result.detail ?? '', /"acceptWorks":94/);
    assert.equal(wroteHoldings(state), false);
    assert.equal(state.snapshotWrites, 0);
  });
  it('95 of 100 is not', async () => assert.notEqual((await at(95, 100)).result.state, 'failed'));
  it('growth is not', async () => assert.notEqual((await at(150, 100)).result.state, 'failed'));
  it('a first run has no baseline to fall short of', async () =>
    assert.notEqual((await at(3, null)).result.state, 'failed'));

  it('an admin run with exactly that count passes it, once', async () => {
    const { result } = await at(50, 100, { trigger: 'admin', acceptWorks: 50 });
    assert.equal(result.state, 'applied');
    assert.match(result.detail ?? '', /short read accepted: 50 works against 100/);
  });
  for (const [what, opts] of [
    ['another count', { trigger: 'admin', acceptWorks: 51 }],
    ['allowStale', { trigger: 'admin', allowStale: true }],
    ['acceptRows', { trigger: 'admin', acceptRows: 50 }],
    ['a cron carrying it', { trigger: 'cron', acceptWorks: 50 }],
  ] as Array<[string, Parameters<typeof runAudiobookSweep>[1]]>) {
    it(`${what} does not`, async () => {
      const { result, state } = await at(50, 100, opts);
      assert.equal(result.state, 'failed');
      assert.equal(wroteHoldings(state), false);
    });
  }

  it('after an accepted drift the advice names both counts', async () => {
    const { result } = await at(
      50,
      100,
      { trigger: 'admin', acceptRows: 20 },
      { snapshot: { etag: '"old"', rowCount: 1000 } },
    );
    assert.match(result.detail ?? '', /\{"acceptRows":20,"acceptWorks":50\}/);
  });
});

describe('🔴 guard 7 — the stale cap', () => {
  it('is the larger of 5 rows and 10%, strictly more than', () => {
    assert.equal(STALE_CAP_ROWS, 5);
    assert.equal(STALE_CAP_PERCENT, 10);
    assert.equal(overStaleCap(5, 5), false);
    assert.equal(overStaleCap(6, 6), true);
    assert.equal(overStaleCap(5, 50), false);
    assert.equal(overStaleCap(6, 50), true);
    assert.equal(overStaleCap(13, 130), false);
    assert.equal(overStaleCap(14, 130), true);
    // The live numbers of 2026-12-01: 132 editions, 220 rungs on the main instance.
    assert.equal(overStaleCap(13, 132), false);
    assert.equal(overStaleCap(14, 132), true);
    assert.equal(overStaleCap(22, 220), false);
    assert.equal(overStaleCap(23, 220), true);
    assert.equal(overStaleCap(0, 0), false);
  });

  /** `gone` live editions the plan will not reproduce, beside one it will. */
  const editions = (gone: number, stale = 0): FakeState['editions'] => [
    { workId: 1, audioKey: 'The Primal Hunter 1', staleAt: null },
    ...Array.from({ length: gone }, (_, i) => ({ workId: 900 + i, audioKey: `gone ${i}`, staleAt: null })),
    ...Array.from({ length: stale }, (_, i) => ({
      workId: 5000 + i,
      audioKey: `long gone ${i}`,
      staleAt: '2026-01-01 00:00:00',
    })),
  ];
  const rungs = (gone: number, stale = 0): FakeState['rungs'] => [
    ...Array.from({ length: 20 }, (_, i) => ({
      series: 'The Primal Hunter',
      indexSort: i + 1,
      staleAt: null,
    })),
    ...Array.from({ length: gone }, (_, i) => ({ series: 'Gone', indexSort: i, staleAt: null })),
    ...Array.from({ length: stale }, (_, i) => ({
      series: 'Long gone',
      indexSort: i,
      staleAt: '2026-01-01 00:00:00',
    })),
  ];
  const tick = async (
    over: Partial<FakeState>,
    opts: Parameters<typeof runAudiobookSweep>[1] = { trigger: 'cron' },
    mode = 'enforce',
  ) => {
    stubFetch(() => csvResponse(csv(20)));
    const { env, state } = fakeEnv(over, { AUDIOBOOK_SWEEP_MODE: mode });
    return { result: await runAudiobookSweep(env, opts), state };
  };

  it('5 editions are marked stale', async () => {
    const { result, state } = await tick({ editions: editions(5) });
    assert.equal(result.state, 'applied');
    assert.equal(state.written.filter((q) => /UPDATE audiobook_edition_holding/.test(q)).length, 5);
  });

  it('6 of 7 live editions: failed, both numbers, NOTHING written, no snapshot', async () => {
    const { result, state } = await tick({ editions: editions(6), rungs: rungs(0) });
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /^stale cap: .*6 of 7 live editions and 0 of 20 live rungs/);
    assert.match(result.detail ?? '', /"allowStale":true/);
    assert.equal(result.plan?.editionStales, 6, 'the counts are on the row');
    assert.deepEqual(state.written, []);
    assert.equal(state.snapshotWrites, 0);
    assert.equal(result.seriesVolumes, null, 'and the other half is not reached');
  });

  it('6 of 26 live rungs: failed, whatever the editions do', async () => {
    const { result, state } = await tick({ rungs: rungs(6) });
    assert.equal(result.state, 'failed');
    assert.match(result.detail ?? '', /0 of 0 live editions and 6 of 26 live rungs/);
    assert.deepEqual(state.written, []);
  });

  it('the share is of the LIVE rows: long-stale ones do not raise the cap', async () => {
    // 100 stale editions beside 7 live ones; counted in, 10% would be 10.
    assert.equal((await tick({ editions: editions(6, 100) })).result.state, 'failed');
    assert.equal((await tick({ rungs: rungs(6, 100) })).result.state, 'failed');
  });

  it('a large table gets its 10%', async () => {
    const works = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      title: `The Primal Hunter ${i + 1}`,
      authors: 'Zogarth',
    }));
    const live = works.map((w) => ({ workId: w.id, audioKey: w.title, staleAt: null }));
    const gone = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ workId: 900 + i, audioKey: `gone ${i}`, staleAt: null }));
    for (const [n, state] of [[11, 'applied'], [12, 'failed']] as const) {
      stubFetch(() => csvResponse(csv(100)));
      const { env } = fakeEnv({ works, editions: [...live, ...gone(n)] });
      // 11 of 111 = 9.9%; 12 of 112 = 10.7%.
      assert.equal((await runAudiobookSweep(env, { trigger: 'cron' })).state, state, `${n} gone`);
    }
  });

  it('shadow and a dry run refuse too — that is what a look before the flip is for', async () => {
    const over = { editions: editions(6) };
    assert.equal((await tick(over, { trigger: 'cron' }, 'shadow')).result.state, 'failed');
    const dry = await tick(over, { trigger: 'admin', dryRun: true });
    assert.equal(dry.result.state, 'failed');
    assert.equal(dry.result.plan?.editionStales, 6);
  });

  it('an admin run with allowStale passes it once, and says so', async () => {
    const { result, state } = await tick({ editions: editions(6) }, { trigger: 'admin', allowStale: true });
    assert.equal(result.state, 'applied');
    assert.match(result.detail ?? '', /stale cap passed: 6 of 7 live editions/);
    assert.equal(state.written.filter((q) => /UPDATE audiobook_edition_holding/.test(q)).length, 6);
    // Nothing remembered: the same plan, next tick, is refused again.
    assert.equal((await tick({ editions: editions(6) })).result.state, 'failed');
  });

  it('a cron or on-add run carrying allowStale does not pass it', async () => {
    const { result } = await tick({ editions: editions(6) }, { trigger: 'cron', allowStale: true });
    assert.equal(result.state, 'failed');
  });

  it('allowStale with dryRun rehearses and writes nothing', async () => {
    const { result, state } = await tick(
      { editions: editions(6) },
      { trigger: 'admin', allowStale: true, dryRun: true },
    );
    assert.equal(result.state, 'shadow');
    assert.deepEqual(state.written, []);
  });

  it('allowStale passes NO other guard', async () => {
    const opts = { trigger: 'admin', allowStale: true } as const;
    assert.equal((await tick({ works: [] }, opts)).result.detail, 'empty-read');
    assert.match(
      (await tick({ snapshot: { etag: '"o"', rowCount: 1000 } }, opts)).result.detail ?? '',
      /^drift/,
    );
    stubFetch(() => csvResponse(csv(20).replace('author', 'writer')));
    const { env } = fakeEnv();
    assert.match((await runAudiobookSweep(env, opts)).detail ?? '', /^header/);
  });

  it('an on-add run never meets it: it stales nothing', async () => {
    const { result } = await tick(
      { editions: editions(6), rungs: rungs(6) },
      { trigger: 'on-add', scope: { kind: 'works', ids: [1] } },
    );
    assert.equal(result.state, 'applied');
  });
});

describe('🔴 guard 2 does not block for ever — acceptRows', () => {
  const OLD = { etag: '"old"', rowCount: 1000 };
  const tick = async (
    opts: Parameters<typeof runAudiobookSweep>[1],
    mode = 'enforce',
    over: Partial<FakeState> = {},
  ) => {
    stubFetch(() => csvResponse(csv(900)));
    const { env, state } = fakeEnv({ snapshot: { ...OLD }, ...over }, { AUDIOBOOK_SWEEP_MODE: mode });
    return { result: await runAudiobookSweep(env, opts), state, env };
  };

  it('the refusal says what to do, with the number to type', async () => {
    const { result } = await tick({ trigger: 'cron' });
    assert.match(result.detail ?? '', /\{"acceptRows":900\}/);
    assert.match(result.detail ?? '', /Nothing was written/);
  });

  it('exactly that count, by an admin: applied, re-baselined, and the next cron tick runs', async () => {
    const { result, state, env } = await tick({ trigger: 'admin', acceptRows: 900 });
    assert.equal(result.state, 'applied');
    assert.match(result.detail ?? '', /drift accepted: 900 rows against 1000/);
    assert.deepEqual(state.snapshot, { etag: '"abc"', rowCount: 900 });
    assert.equal((await runAudiobookSweep(env, { trigger: 'cron' })).state, 'applied');
  });

  it('in shadow it re-baselines as well', async () => {
    const { result, state } = await tick({ trigger: 'admin', acceptRows: 900 }, 'shadow');
    assert.equal(result.state, 'shadow');
    assert.deepEqual(state.snapshot, { etag: '"abc"', rowCount: 900 });
  });

  for (const [what, opts] of [
    ['no flag', { trigger: 'admin' }],
    ['one row off, below', { trigger: 'admin', acceptRows: 899 }],
    ['one row off, above', { trigger: 'admin', acceptRows: 901 }],
    ['the old count', { trigger: 'admin', acceptRows: 1000 }],
    ['acceptWorks', { trigger: 'admin', acceptWorks: 900 }],
    ['a cron carrying it', { trigger: 'cron', acceptRows: 900 }],
  ] as Array<[string, Parameters<typeof runAudiobookSweep>[1]]>) {
    it(`${what}: still refused, baseline untouched`, async () => {
      const { result, state } = await tick(opts);
      assert.equal(result.state, 'failed');
      assert.match(result.detail ?? '', /^drift/);
      assert.deepEqual(state.snapshot, OLD);
      assert.equal(wroteHoldings(state), false);
    });
  }

  it('a dry run with it rehearses, and does not re-baseline', async () => {
    const { result, state } = await tick({ trigger: 'admin', acceptRows: 900, dryRun: true });
    assert.equal(result.state, 'shadow');
    assert.deepEqual(state.snapshot, OLD);
  });

  it('a shrink that also trips the stale cap needs both flags, and says so', async () => {
    const over = {
      editions: Array.from({ length: 6 }, (_, i) => ({ workId: 900 + i, audioKey: `g${i}`, staleAt: null })),
    };
    const one = await tick({ trigger: 'admin', acceptRows: 900 }, 'enforce', over);
    assert.equal(one.result.state, 'failed');
    assert.match(one.result.detail ?? '', /^stale cap.*beside the accept flag/);
    assert.deepEqual(one.state.snapshot, OLD, 'a refused run re-baselines nothing');
    const both = await tick({ trigger: 'admin', acceptRows: 900, allowStale: true }, 'enforce', over);
    assert.equal(both.result.state, 'applied');
    assert.match(both.result.detail ?? '', /drift accepted.*; stale cap passed/);
  });
});
