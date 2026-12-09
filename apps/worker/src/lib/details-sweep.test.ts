/**
 * The hourly missing-details sweep.
 *
 * These tests exist for the failure modes a scheduled job has that a request
 * does not: nobody is watching, there is no response to go wrong, and (measured
 * in the sibling project 2026-08-13) a scheduled Worker's logs defeated three
 * separate `wrangler tail` attempts. So the properties pinned here are the ones
 * whose failure would be silent — it converges, it stays inside the subrequest
 * budget, it never throws, and the cron string it dispatches on still exists.
 *
 * ⚠️ Unlike the sibling project's version of this file, **nothing here is a
 * copy of the logic under test.** The decision — which books to ask, in what
 * order, how many — is `planSweep`, which is pure, so it is exercised directly.
 * The parts that need D1 are reached through the real `runDetailsSweep` with an
 * environment that cannot answer, which is itself one of the cases worth
 * pinning.
 */
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Env } from '../env.js';
import type { DonorDetailsReply } from '../routes/donor.js';
import type { DonorCandidate } from '../routes/donor.js';
import {
  DETAILS_SWEEP_CRON,
  DONOR_FUZZY_RUN_MODEL,
  FREE_LADDER_SUBREQUESTS,
  MAX_DONORS_ASKED,
  SUBREQUEST_CEILING,
  SWEEP_BUDGET,
  SWEEP_LIMIT,
  SWEEP_QUEUE_READS,
  SWEEP_SLACK,
  askDonor,
  askDonorsInOrder,
  donorAskUrl,
  donorCopySentence,
  donorNothingSentence,
  donorsAsked,
  donorFindings,
  estimateSubrequests,
  judgedOutcome,
  planSweep,
  runDetailsSweep,
  sweepMode,
  unaskedGaps,
  type DonorAsk,
  type SweepCandidate,
} from './details-sweep.js';
import { FREE_DETAILS_SUBREQUESTS } from './free-details.js';
import { heldForPerson } from './research-run.js';

function candidate(overrides: Partial<SweepCandidate> = {}): SweepCandidate {
  const missing = overrides.missing ?? (['firstPublished', 'description'] as const);
  return {
    workId: 1,
    title: 'Unsouled',
    authors: 'Will Wight',
    missing,
    // Defaults to `missing`, which is what `detailAsks` returns for every book
    // that is not being asked its series. A test about the companion ask sets
    // it explicitly.
    asks: missing,
    asked: [],
    lastAttemptAt: null,
    ...overrides,
  };
}

/**
 * A D1 that can answer the sweep's two QUEUE READS and nothing else.
 *
 * ⚠️ Routed on a marker unique to each of the four statements
 * `listWorksNeedingDetails` + `detailsRunHistory` issue, and it THROWS on
 * anything else on purpose: a fake that answered an unrecognised query with an
 * empty list would let a test go green while the code asked something entirely
 * different. It is deliberately not a database — every test that needs one of
 * those uses the real `wrangler d1` path in `scripts/`.
 */
function fakeQueueDb(rows: {
  works: unknown[];
  times: unknown[];
  doneRuns: unknown[];
  aliases?: unknown[];
}): unknown {
  const answer = (sql: string): unknown[] => {
    if (sql.includes('FROM work_alias')) return rows.aliases ?? [];
    if (sql.includes('GROUP BY r.work_id')) return rows.times;
    if (sql.includes("r.status = 'done'")) return rows.doneRuns;
    if (sql.includes('FROM work w')) return rows.works;
    throw new Error(`fakeQueueDb was asked something it does not model: ${sql.slice(0, 80)}`);
  };
  return {
    prepare(sql: string) {
      const stmt = {
        bind: () => stmt,
        all: async () => ({ results: answer(sql), success: true, meta: {} }),
        first: async () => answer(sql)[0] ?? null,
      };
      return stmt;
    },
  };
}

// ---------------------------------------------------------------------------
// Convergence — the money loop this feature would otherwise be
// ---------------------------------------------------------------------------

test('a book whose every open gap has already been asked is not asked again', () => {
  // ⚠️ THE test. This catalog's queue does not converge on its own: a run that
  // answers `identified: false` writes no verdict, so the gap survives — and
  // per isbn-ladder.md §4.2 that is the EXPECTED outcome for roughly half this
  // library. Without this rule the sweep re-buys the same nothing every hour,
  // for ever.
  const plan = planSweep([
    candidate({ workId: 1, missing: ['firstPublished', 'description'], asked: ['firstPublished', 'description'], lastAttemptAt: '2026-08-16 07:00:00' }),
  ]);
  assert.deepEqual(plan.pick, []);
  assert.equal(plan.deferred, 0, 'not deferred — settled, and off the list entirely');
});

test('a gap that has never been asked about makes the book eligible again', () => {
  // The other half of the same rule. A person types in a series name, so
  // "which volume is this?" becomes askable for the first time — a new
  // question, not a re-run of an old one.
  const plan = planSweep([
    candidate({
      workId: 4,
      missing: ['seriesIndex', 'description'],
      asked: ['firstPublished', 'series', 'description'],
      lastAttemptAt: '2026-08-16 07:00:00',
    }),
  ]);
  assert.equal(plan.pick.length, 1);
});

test('unaskedGaps counts a field as asked whether or not it was answered', () => {
  // The distinction the whole mechanism rests on. `description` was asked and
  // came back with nothing; that is what stops it repeating.
  assert.deepEqual(unaskedGaps(['firstPublished', 'description'], ['description']), [
    'firstPublished',
  ]);
  assert.deepEqual(unaskedGaps(['description'], ['description']), []);
  assert.deepEqual(unaskedGaps(['description'], []), ['description']);
});

test('a gap a finished run did not close is asked once, not hourly', () => {
  // The volume number was the standing example, and it is no longer one: the
  // gap test demanded a printed form nothing in the pipeline wrote, which by
  // 2026-08-19 had made 55 of the friend instance's 55 remaining rows
  // unclosable. The owner made the printed form optional and the predicate now
  // reads the sort alone (`docs/info/volume-numbers.md`).
  //
  // ⚠️ The RULE this pins survives that entirely, which is why the test does:
  // an open gap whose question a finished run already put is asked once,
  // whatever the field and whatever the reason it stayed open. Asked once is a
  // reasonable price; asked every hour is a subscription.
  const stillOpen = candidate({
    workId: 9,
    missing: ['seriesIndex'],
    asked: ['seriesIndex'],
    lastAttemptAt: '2026-08-16 07:00:00',
  });
  assert.deepEqual(planSweep([stillOpen]).pick, []);
});

// ---------------------------------------------------------------------------
// Rotation — nothing may starve
// ---------------------------------------------------------------------------

test('never-attempted books go first, then the longest-waiting', () => {
  // Both ceilings lifted, because this pins the ORDER and nothing else. (The
  // real budget would take two of these three, which is what the tests below
  // are for.)
  const plan = planSweep(
    [
      candidate({ workId: 1, lastAttemptAt: '2026-08-16 06:00:00', asked: ['series'] }),
      candidate({ workId: 2, lastAttemptAt: null }),
      candidate({ workId: 3, lastAttemptAt: '2026-08-15 06:00:00', asked: ['series'] }),
    ],
    3,
    1000,
  );
  assert.deepEqual(
    plan.pick.map((c) => c.workId),
    [2, 3, 1],
  );
});

test('a book that fails every time costs one slot, not every slot', () => {
  // The queue is sorted by title, so taking its head each hour would hand the
  // same book to the same failure for ever and never reach the rest. An
  // errored run is not recorded as asked — deliberately, it never got an
  // answer — so `lastAttemptAt` is the only thing that moves it aside.
  const failing = candidate({ workId: 1, lastAttemptAt: '2026-08-16 07:00:00' });
  const waiting = candidate({ workId: 2, lastAttemptAt: null });
  const plan = planSweep([failing, waiting], 1);
  assert.deepEqual(
    plan.pick.map((c) => c.workId),
    [2],
  );
  assert.equal(plan.deferred, 1);
});

// ---------------------------------------------------------------------------
// The two ceilings: money and subrequests
// ---------------------------------------------------------------------------

test('the cap is the per-hour cost ceiling, and it is small', () => {
  // Guards the money, not the code. Each run costs ~2 cents
  // (RESEARCH_CENTS_EACH.low), so this is ~4 cents an hour at the very worst
  // and only while a backlog exists. If somebody raises it, they should have to
  // change a test that says why it was low.
  assert.ok(SWEEP_LIMIT <= 4, `SWEEP_LIMIT is ${SWEEP_LIMIT}; each book costs real money`);
});

test('the estimated tick stays inside a Worker invocation, worst case', () => {
  // ⚠️ Exceeding 50 subrequests TERMINATES the invocation rather than throwing,
  // and in scheduled() that is completely silent. The queue reads plus the
  // budget must leave slack, because the per-book figure is an estimate.
  //
  // 🔴 2026-12-08: this used to read `SWEEP_BUDGET + 2`, "two queue reads". The
  // reads were COUNTED that day and are five on a donor instance
  // (listWorksNeedingDetails 1, detailsRunHistory 3, the donor-alias read 1), so
  // the old 46 really allowed 51. Pinned as numbers so a change has to say so.
  assert.equal(SWEEP_QUEUE_READS, 5);
  assert.equal(SWEEP_BUDGET, 43, '50 − 5 queue reads − 2 slack');
  assert.ok(
    SWEEP_BUDGET + SWEEP_QUEUE_READS + SWEEP_SLACK <= SUBREQUEST_CEILING,
    `${SWEEP_BUDGET} + ${SWEEP_QUEUE_READS} queue reads + ${SWEEP_SLACK} slack exceeds ${SUBREQUEST_CEILING}`,
  );
  assert.equal(SUBREQUEST_CEILING, 50);
});

test('a book with every field missing takes the tick to itself', () => {
  // 12 + 18 (free ladder) + 4x4 = 46 each; two of them is 92, past the budget
  // and past the ceiling. It is picked alone rather than fitted in beside another.
  //
  // Since 2026-12-08 (budget 46 -> 43, the queue reads counted) one such book is
  // itself over budget, so it is the rule-4 admission, named in `overBudget`.
  //
  // ⚠️ This is the case that forced SWEEP_BUDGET 44 -> 46 when rung 2 went live
  // (2026-08-25). `planSweep` BREAKS rather than continues, and this book sorts
  // first (never attempted), so at 44 the sweep would have picked NOTHING every
  // hour instead of deferring it. A four-gap book is the one the sweep is for.
  const greedy = (id: number) =>
    candidate({ workId: id, missing: ['firstPublished', 'series', 'seriesIndex', 'description'] });
  const plan = planSweep([greedy(1), greedy(2)]);
  assert.equal(plan.pick.length, 1);
  assert.equal(plan.deferred, 1);
  assert.equal(plan.estimated, 46);
  assert.deepEqual(plan.overBudget, { workId: 1, cost: 46, budget: SWEEP_BUDGET });
});

// ---------------------------------------------------------------------------
// Rule 4 — the anti-stall. A book that fits nowhere still gets its turn.
// ---------------------------------------------------------------------------

/** Both paths live, which is what BOTH instances actually are (measured 2026-08-26). */
const BOTH = { ai: true, donor: true };

test('an unaffordable book at the HEAD is admitted alone rather than stalling the tick', () => {
  // ⚠️ THE regression test for the 2026-08-26 fix. MEASURED on padhard the same
  // day: work #541 "Raising Jesca", never attempted, owing all four details,
  // priced 12 + 18 + 6 + 16 = 52 against a budget of 46 — with 90 eligible books
  // behind it and ZERO picked, every hour, silently.
  const head = candidate({
    workId: 541,
    missing: ['firstPublished', 'series', 'seriesIndex', 'description'],
  });
  const cost = estimateSubrequests(head.asks.length, BOTH);
  assert.ok(cost > SWEEP_BUDGET, `the fixture must not fit: ${cost} vs ${SWEEP_BUDGET}`);

  const plan = planSweep([head], SWEEP_LIMIT, SWEEP_BUDGET, BOTH);
  assert.deepEqual(plan.pick.map((c) => c.workId), [541], 'the head takes the tick alone');
  assert.equal(plan.estimated, cost);
  assert.deepEqual(plan.overBudget, { workId: 541, cost, budget: SWEEP_BUDGET });
  assert.equal(plan.nothingPicked, null, 'something WAS picked — this is not a nothing tick');
});

test('admitting an unaffordable head does not reorder the rotation', () => {
  // The cheap book behind the expensive one must NOT be promoted past it — that
  // is the reordering `break` exists to prevent, and rule 4 must not smuggle it
  // back in. The head is still the head; everything else is deferred.
  const head = candidate({
    workId: 541,
    missing: ['firstPublished', 'series', 'seriesIndex', 'description'],
  });
  const cheap = candidate({ workId: 547, missing: ['description'] });
  const plan = planSweep([head, cheap], SWEEP_LIMIT, SWEEP_BUDGET, BOTH);

  assert.deepEqual(plan.pick.map((c) => c.workId), [541]);
  assert.equal(plan.deferred, 1, 'the cheap book waits its turn — it is not promoted');
  assert.equal(plan.overBudget?.workId, 541);
});

test('an unaffordable book that is NOT the head is deferred, exactly as before', () => {
  // Rule 4 is a floor under an empty pick, not a licence to overspend. With a
  // book already picked, the expensive one behind it still `break`s.
  const cheap = candidate({ workId: 1, missing: ['description'] });
  const greedy = candidate({
    workId: 2,
    missing: ['firstPublished', 'series', 'seriesIndex', 'description'],
    lastAttemptAt: '2026-08-20 00:00:00',
  });
  const plan = planSweep([cheap, greedy], SWEEP_LIMIT, SWEEP_BUDGET, BOTH);

  assert.deepEqual(plan.pick.map((c) => c.workId), [1]);
  assert.equal(plan.deferred, 1);
  assert.equal(plan.overBudget, null, 'nothing was admitted over budget');
  assert.ok(plan.estimated <= SWEEP_BUDGET);
});

test('"nothing picked" says WHY, and the reasons are not interchangeable', () => {
  // ⚠️ The indistinguishability this fix exists to end: a tick that planned zero
  // books used to look exactly like a tick with an empty queue. These are three
  // different facts and they now read as three different sentences.
  const empty = planSweep([], SWEEP_LIMIT, SWEEP_BUDGET, BOTH);
  assert.match(empty.nothingPicked ?? '', /queue is empty/);

  const allAsked = planSweep(
    [
      candidate({ workId: 1, missing: ['description'], asked: ['description'] }),
      candidate({ workId: 2, missing: ['description'], asked: ['description'] }),
    ],
    SWEEP_LIMIT,
    SWEEP_BUDGET,
    BOTH,
  );
  assert.equal(allAsked.pick.length, 0);
  assert.match(allAsked.nothingPicked ?? '', /already been asked/);
  assert.notEqual(allAsked.nothingPicked, empty.nothingPicked);

  // And the case that used to produce a silent empty pick now produces neither
  // an empty pick nor a reason — it produces a named over-budget admission.
  const unaffordable = planSweep(
    [
      candidate({
        workId: 541,
        missing: ['firstPublished', 'series', 'seriesIndex', 'description'],
      }),
    ],
    SWEEP_LIMIT,
    SWEEP_BUDGET,
    BOTH,
  );
  assert.equal(unaffordable.nothingPicked, null);
  assert.ok(unaffordable.overBudget, 'the expensive tick is named, not silent');
});

test('an ordinary AI book is picked and stays inside the budget', () => {
  // The common shape by a distance: every work in this catalog was missing its
  // year and its description when the queue was measured (2026-08-10). Since the
  // free-details ladder is now counted (audit HIGH, details-sweep.ts:328), an
  // AI-only two-gap book estimates at 12 + 18 + 8 = 38, so a single one fits
  // under the budget (46 then, 43 since 2026-12-08) but TWO (76) no longer do — the ladder cost
  // that was silently overrunning the 50-subrequest ceiling is now honest.
  const one = planSweep([candidate({ workId: 1 })]);
  assert.equal(one.pick.length, 1);
  assert.ok(one.estimated <= SWEEP_BUDGET, `${one.estimated} over budget`);

  const two = planSweep([candidate({ workId: 1 }), candidate({ workId: 2 })]);
  assert.equal(two.pick.length, 1, 'two AI books really cost 76 > 46 — one is picked, honestly');
  assert.equal(two.deferred, 1);
  assert.ok(two.estimated <= SWEEP_BUDGET);
});

test('the item cap binds even when the budget would allow more', () => {
  // A deliberately generous budget so the BUDGET is not what binds — this test
  // isolates the item cap. (Under the real budget (43), the free-ladder cost means
  // even one-field AI books at 34 each let only one through, so the cap and the
  // budget can no longer be exercised by the same fixture.)
  const cheap = (id: number) => candidate({ workId: id, missing: ['description'] });
  const plan = planSweep([cheap(1), cheap(2), cheap(3), cheap(4)], SWEEP_LIMIT, 500);
  assert.equal(plan.pick.length, SWEEP_LIMIT);
});

test('the per-book estimate is per field, because auto-apply is per field', () => {
  // AI_ONLY: 12 (claimRun+runDetailsResearch bookkeeping) + the free-details
  // ladder runDetailsResearch now always runs first + 4·fields.
  //
  // ⚠️ Derived from FREE_LADDER_SUBREQUESTS, not typed: the constant it prices
  // was left at 11 through two new rungs (F1, 2026-08-25), and a test that
  // re-typed the total would have gone green beside it.
  assert.equal(estimateSubrequests(0), 12 + FREE_LADDER_SUBREQUESTS);
  assert.equal(estimateSubrequests(4), 12 + FREE_LADDER_SUBREQUESTS + 16);
});

test('the free-details ladder is COUNTED — an AI book estimate includes every rung', () => {
  // ⚠️ Regression guard (2026-08 audit HIGH, details-sweep.ts:328): the estimate
  // once counted 0 for the free ladder that runDetailsResearch always runs, so a
  // sweep could pick two books whose real cost is ~74 against the 50 ceiling and
  // overrun the invocation silently. The ladder is AI-only (gated by
  // `if (!mode.ai) continue;`), so it must move the AI estimate and NOT the
  // donor-only one.
  const aiOnly = estimateSubrequests(2, { ai: true, donor: false });
  const donorOnly = estimateSubrequests(2, { ai: false, donor: true });
  assert.equal(aiOnly, 12 + FREE_LADDER_SUBREQUESTS + 8, 'AI two-gap book: 12 + ladder + 0 + 8');
  assert.equal(donorOnly, 13, 'donor-only two-gap book is unchanged — no free ladder');
  // Two AI-only two-gap books really cost past 50, so the free ladder must be
  // enough to push a two-book AI-only estimate past the ceiling.
  assert.ok(2 * aiOnly > 50, 'two AI books must no longer fit one 50-subrequest tick');
});

test('⚠️ the ladder price is DERIVED from the ladder — a new rung cannot land unpriced', () => {
  // F1, 2026-08-25: `FREE_LADDER_SUBREQUESTS` read 11 while Hardcover and
  // Wikidata had already been appended to `freeDetailsFor`'s rungs, and the
  // enumeration it was copied from never counted the `getWork` that
  // `updateWork` does before it writes. Four short per AI book, against a
  // ceiling whose overrun does not throw — it silently kills the invocation.
  //
  // The number now comes from `FREE_LADDER_RUNGS`, plus exactly what
  // `runDetailsResearch` spends around the ladder: `listAliasesForWork` before
  // and the `getWork` re-read after. `free-details.test.ts` proves the ladder
  // half against a real worst-case run.
  assert.equal(FREE_LADDER_SUBREQUESTS, FREE_DETAILS_SUBREQUESTS + 2);
  assert.equal(FREE_LADDER_SUBREQUESTS, 18, 'today: 16 in the ladder + 2 around it');
});

// ---------------------------------------------------------------------------
// The donor path (owner ask 2026-08-16: check other libraries before the AI)
// ---------------------------------------------------------------------------

test('sweepMode: the donor needs BOTH its vars; either alone is not a donor', () => {
  // Half a configuration silently doing nothing is this codebase's named
  // enemy — a URL with no token would fetch and be refused every tick.
  // Since 2026-12-08 the mode also carries the parsed donor list (§4b).
  assert.deepEqual(sweepMode({}), { ai: false, donor: false, donors: [] });
  assert.deepEqual(sweepMode({ DONOR_URL: 'https://library.heygabi.ai' }), {
    ai: false,
    donor: false,
    donors: [],
  });
  assert.deepEqual(sweepMode({ DONOR_TOKEN: 't' }), { ai: false, donor: false, donors: [] });
  assert.deepEqual(
    sweepMode({ DONOR_URL: 'https://library.heygabi.ai', DONOR_TOKEN: 't' }),
    { ai: false, donor: true, donors: ['https://library.heygabi.ai'] },
  );
  assert.deepEqual(sweepMode({ ANTHROPIC_API_KEY: 'k' }), { ai: true, donor: false, donors: [] });
});

test('the estimate is mode-aware — a donor-blind estimate silently kills the invocation', () => {
  // Header table: AI 12; donor 5 alone, 6 where a judge is possible (the judge
  // is a second fetch, and an exact MISS is the ordinary case); apply 4 per
  // field, spent once by whichever rung answered.
  assert.equal(estimateSubrequests(2, { ai: false, donor: true }), 13);
  assert.equal(estimateSubrequests(2, { ai: true, donor: true }), 12 + FREE_LADDER_SUBREQUESTS + 6 + 8);
  assert.equal(estimateSubrequests(4, { ai: true, donor: true }), 12 + FREE_LADDER_SUBREQUESTS + 6 + 16);
});

test('the judged rung is COUNTED, not assumed free — the estimate rose by exactly one fetch', () => {
  // ⚠️ The arithmetic is load-bearing: exceeding 50 subrequests terminates the
  // invocation silently. A rung added without moving this number is a rung
  // that eventually kills a tick mid-book.
  const withJudge = estimateSubrequests(2, { ai: true, donor: true });
  const donorOnly = estimateSubrequests(2, { ai: false, donor: true });
  const aiOnly = estimateSubrequests(2, { ai: true, donor: false });
  assert.equal(withJudge - (donorOnly + aiOnly - 4 * 2), 1, 'exactly one extra fetch, the judge call');
});

test('with both paths live, two ordinary books no longer fit one tick — one is picked, honestly', () => {
  // 2 × 44 = 88 is past the whole ceiling (the ~74 the audit measured). Fitting
  // both in on an estimate blind to the free ladder is exactly the
  // silent-termination bug the budget exists for.
  //
  // Since 2026-12-08 (budget 43) one ordinary two-ask book at 44 is itself the
  // rule-4 admission — the tick shape is unchanged (one book), and the over-
  // budget line now says what the old "inside the budget" hid.
  const plan = planSweep(
    [candidate({ workId: 1 }), candidate({ workId: 2 })],
    SWEEP_LIMIT,
    SWEEP_BUDGET,
    { ai: true, donor: true },
  );
  assert.equal(plan.pick.length, 1);
  assert.equal(plan.deferred, 1);
  assert.equal(plan.estimated, 44);
  assert.equal(plan.overBudget?.workId, 1);
});

test('donorFindings proposes only what was unasked, only what is usable, as donor-sourced', () => {
  const reply: DonorDetailsReply = {
    matched: true,
    workId: 7,
    title: 'The Way of Kings',
    details: {
      firstPublished: 2010,
      series: 'The Stormlight Archive',
      seriesIndex: 1,
      description: 'A description the donor holds.',
    },
  };
  // `description` was already asked here — the donor volunteering it must not
  // re-open a settled question.
  const findings = donorFindings(['firstPublished', 'series', 'seriesIndex'], reply, 'https://library.heygabi.ai');
  assert.deepEqual(
    findings.map((f) => f.field),
    ['firstPublished', 'series', 'seriesIndex'],
    'DETAIL_FIELDS order, series before seriesIndex — the apply path depends on it',
  );
  for (const f of findings) {
    assert.equal(f.sourceTier, 'donor', 'a copied value must never wear a web tier');
    assert.equal(f.value.kind, 'found');
    assert.equal(f.sourceUrl, 'https://library.heygabi.ai/work/7');
  }
  assert.equal(findings[0]?.value.value, 2010);
});

test('donorFindings drops blanks and non-scalars instead of proposing overwrites', () => {
  const reply = {
    matched: true,
    workId: 7,
    title: 'X',
    details: { firstPublished: null, series: '   ', description: { nested: 'garbage' } },
  } as unknown as DonorDetailsReply;
  assert.deepEqual(donorFindings(['firstPublished', 'series', 'description'], reply, 'https://d'), []);
});

test('an unmatched donor reply proposes nothing at all', () => {
  assert.deepEqual(
    donorFindings(['firstPublished'], { matched: false, details: {} }, 'https://d'),
    [],
  );
});

test('donorFindings merges seriesIndexDisplay into seriesIndex value for applyFinding', () => {
  const reply: DonorDetailsReply = {
    matched: true,
    workId: 7,
    title: 'Unsouled',
    details: { series: 'Cradle', seriesIndex: 1 },
    seriesIndexDisplay: 'Volume 01',
  };
  const findings = donorFindings(['series', 'seriesIndex'], reply, 'https://library.heygabi.ai');
  const siF = findings.find((f) => f.field === 'seriesIndex');
  assert.equal(siF?.value.value, 'Volume 01', 'the printed form is the value — applyFinding writes both sort and display from it');
});

test('donorFindings uses bare sort when no seriesIndexDisplay is present', () => {
  const reply: DonorDetailsReply = {
    matched: true,
    workId: 7,
    title: 'Unsouled',
    details: { series: 'Cradle', seriesIndex: 1 },
  };
  const findings = donorFindings(['series', 'seriesIndex'], reply, 'https://library.heygabi.ai');
  const siF = findings.find((f) => f.field === 'seriesIndex');
  assert.equal(siF?.value.value, 1, 'the sort number travels as-is when no printed form is available');
});

test('donor-only mode: no AI key no longer skips the tick', async () => {
  // ⚠️ THE key behaviour of the donor build: her instance has no
  // ANTHROPIC_API_KEY and its sweep used to skip every tick. With a donor
  // configured it must get PAST the key gate — proven here by it reaching the
  // queue read and reporting that failure, with the honest mode note first.
  const env = {
    DONOR_URL: 'https://library.heygabi.ai',
    DONOR_TOKEN: 'set',
    DB: {
      prepare() {
        throw new Error('D1 is gone');
      },
    },
  } as unknown as Env;

  const result = await runDetailsSweep(env);
  assert.deepEqual(result.skipped, [
    'no ANTHROPIC_API_KEY — donor-only mode',
    'queue read failed: D1 is gone',
  ]);
  assert.equal(result.attempted, 0);
});

test('an empty queue plans nothing at all, and SAYS the queue was empty', () => {
  assert.deepEqual(planSweep([]), {
    pick: [],
    deferred: 0,
    estimated: 0,
    overBudget: null,
    nothingPicked: 'the queue is empty — nothing in the catalogue owes a detail',
  });
});

test('a tick that planned nothing names the reason in `skipped`', async () => {
  // ⚠️ Through the REAL `runDetailsSweep`, because the wording is the point: the
  // `skipped` array is the only line anybody ever reads about this job, and a
  // sweep that planned nothing must not be indistinguishable from one with
  // nothing to do. The fixture is a work that still OWES three details but has
  // already been ASKED all three — the convergence rule doing its job, which is
  // a different fact from an empty queue and now reads as one.
  const env = {
    ANTHROPIC_API_KEY: 'set',
    DB: fakeQueueDb({
      works: [
        {
          id: 1,
          title: 'Unsouled',
          authors: 'Will Wight',
          series: null,
          series_index_sort: null,
          series_index_display: null,
          first_published: null,
          description: null,
          verdicts: null,
        },
      ],
      times: [
        {
          work_id: 1,
          last_ok_at: '2026-08-20 00:00:00',
          last_error_at: null,
          last_error_message: null,
        },
      ],
      doneRuns: [
        {
          work_id: 1,
          work_title: 'Unsouled',
          input_title: 'Unsouled',
          input_aliases: null,
          unfilled: ',firstPublished,series,description,',
        },
      ],
    }),
  } as unknown as Env;

  const result = await runDetailsSweep(env);
  assert.equal(result.queued, 1, 'the book is still on the worklist — it owes three details');
  assert.equal(result.eligible, 0);
  assert.equal(result.attempted, 0);
  assert.deepEqual(result.skipped, [
    'planned nothing — all 1 book(s) on the queue have already been asked everything they owe',
  ]);
});

// ---------------------------------------------------------------------------
// It never throws — the one guarantee scheduled() depends on
// ---------------------------------------------------------------------------

test('no API key: it says so once and spends nothing', async () => {
  const result = await runDetailsSweep({} as Env);
  assert.deepEqual(result.skipped, ['no ANTHROPIC_API_KEY']);
  assert.equal(result.attempted, 0);
});

// ---------------------------------------------------------------------------
// The two files that have to agree
// ---------------------------------------------------------------------------

test('the cron string the handler dispatches on matches wrangler.toml', async () => {
  // These are two separate files and the match is by string. A rename in one
  // stops the sweep firing and reports nothing at all — and this Worker's
  // scheduled() deliberately does NOTHING for an unrecognised cron rather than
  // guessing, so the silence would be total.
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  // fileURLToPath, not a URL object: the Workers TS lib's URL is not node:url's
  // URL, and readFileSync(URL) fails to typecheck across the two.
  const toml = readFileSync(fileURLToPath(new URL('../../wrangler.toml', import.meta.url).href), 'utf8');
  assert.ok(
    toml.includes(`"${DETAILS_SWEEP_CRON}"`),
    `wrangler.toml has no cron entry "${DETAILS_SWEEP_CRON}" — the sweep would never fire`,
  );
});

// ---------------------------------------------------------------------------
// Rung 2: the judged donor match (owner ask 2026-08-16, "fuzzy match before
// going to web"). Everything that decides what gets WRITTEN is pure, so it is
// pinned here without a model, a donor or a database.
// ---------------------------------------------------------------------------

function donorCandidate(overrides: Partial<DonorCandidate> = {}): DonorCandidate {
  return {
    workId: 42,
    title: 'Unsouled',
    authors: 'Will Wight',
    fold: 'unsouled',
    titleScore: 0.5,
    authorAgrees: true,
    details: { firstPublished: 2016, series: 'Cradle', seriesIndex: 1 },
    ...overrides,
  };
}

test('⚠️ a donor-only instance never asks for a shortlist it could not judge', () => {
  // THE no-key guarantee, and it is a property of the REQUEST, not of a branch
  // further in: her sweep has no ANTHROPIC_API_KEY, so the URL it sends must be
  // the one it sent before this rung existed.
  const withoutAi = donorAskUrl('https://library.heygabi.ai', 'Unsouled', 'Will Wight', false);
  assert.ok(!withoutAi.includes('candidates'), 'a shortlist costs the donor reads nobody here can use');
  assert.equal(
    withoutAi,
    'https://library.heygabi.ai/api/donor/details?title=Unsouled&author=Will+Wight',
  );
  const withAi = donorAskUrl('https://library.heygabi.ai', 'Unsouled', 'Will Wight', true);
  assert.ok(withAi.includes('candidates=1'));
});

test('⚠️ the aliases ride in the SAME request — one subrequest however many there are', () => {
  // The cross-instance identity bridge (2026-08-26). padhard #348 is
  // "Isles of the Emberdark: A Cosmere Novel" and main #4 is
  // "Isles of the Emberdark"; `work_key` bakes the printed title in and is a
  // PERSISTED key, so the alias is what makes them one book. It travels as
  // repeated `alias=` parameters rather than a second fetch, which is what
  // keeps `estimateSubrequests` — and the free ladder's budget — unchanged.
  const url = donorAskUrl(
    'https://library.heygabi.ai',
    'Isles of the Emberdark: A Cosmere Novel',
    'Brandon Sanderson',
    false,
    ['Isles of the Emberdark', 'Emberdark'],
  );
  const parsed = new URL(url);
  assert.deepEqual(parsed.searchParams.getAll('alias'), [
    'Isles of the Emberdark',
    'Emberdark',
  ]);
  assert.equal(parsed.pathname, '/api/donor/details', 'one path, one fetch');
});

test('no aliases: the URL is byte-for-byte what it was before the rung existed', () => {
  assert.equal(
    donorAskUrl('https://library.heygabi.ai', 'Unsouled', 'Will Wight', false, []),
    donorAskUrl('https://library.heygabi.ai', 'Unsouled', 'Will Wight', false),
  );
  // A blank alias is dropped rather than sent as an empty parameter.
  assert.equal(
    donorAskUrl('https://library.heygabi.ai', 'Unsouled', 'Will Wight', false, ['  ']),
    'https://library.heygabi.ai/api/donor/details?title=Unsouled&author=Will+Wight',
  );
});

test('a confident verdict applies, wearing the judged tier rather than the exact one', () => {
  const outcome = judgedOutcome(
    { verdict: 'same', workId: 42, confidence: 'high', why: 'Same author; the title adds the series.' },
    [donorCandidate()],
    ['firstPublished', 'series', 'seriesIndex'],
    'https://library.heygabi.ai',
  );
  assert.equal(outcome.kind, 'apply');
  if (outcome.kind !== 'apply') return;
  assert.deepEqual(
    outcome.findings.map((f) => f.field),
    ['firstPublished', 'series', 'seriesIndex'],
    'DETAIL_FIELDS order — series before seriesIndex, which the apply path depends on',
  );
  for (const f of outcome.findings) {
    assert.equal(
      f.sourceTier,
      'donor_fuzzy',
      '⚠️ a MATCHED-by-model copy must never wear the exact rung’s tier — migration 0321',
    );
    assert.equal(f.sourceUrl, 'https://library.heygabi.ai/work/42');
    assert.match(String(f.value.basis), /high confidence/);
  }
});

test('⚠️ an unsure verdict proposes, and is structurally incapable of applying itself', () => {
  const outcome = judgedOutcome(
    { verdict: 'unsure', workId: 42, confidence: 'medium', why: 'Could be the omnibus.' },
    [donorCandidate()],
    ['firstPublished'],
    'https://d',
  );
  assert.equal(outcome.kind, 'pending', 'not confident is not a licence to write');
  if (outcome.kind !== 'pending') return;
  const [f] = outcome.findings;
  assert.equal(f?.sourceTier, 'donor_fuzzy');
  assert.match(String(f?.value.basis), /NOT confident/);
  // The guarantee that outlives this tick: `autoApplyFindings` is default-deny
  // on the judged tier, so the ordinary research run an hour from now cannot
  // sweep this proposal up on its way past.
  assert.equal(heldForPerson('donor_fuzzy', 7, undefined), true, 'no opt-in: held');
  assert.equal(heldForPerson('donor_fuzzy', 7, {}), true, 'an options object is not an opt-in');
  assert.equal(
    heldForPerson('donor_fuzzy', 7, { applyJudgedDonorFromRun: 8 }),
    true,
    '⚠️ another run’s confident verdict authorises nothing about THIS proposal',
  );
  assert.equal(heldForPerson('donor_fuzzy', 7, { applyJudgedDonorFromRun: 7 }), false);
  assert.equal(heldForPerson('donor', 7, undefined), false, 'an exact copy is unaffected');
  assert.equal(heldForPerson('community', 7, undefined), false, 'a web claim is unaffected');
});

test('a same-work verdict at medium confidence is a proposal, not an answer', () => {
  const outcome = judgedOutcome(
    { verdict: 'same', workId: 42, confidence: 'medium', why: 'Probably.' },
    [donorCandidate()],
    ['firstPublished'],
    'https://d',
  );
  assert.equal(outcome.kind, 'pending', 'only same + high writes unattended');
});

test('"different" writes nothing at all and costs no bookkeeping', () => {
  const outcome = judgedOutcome(
    { verdict: 'different', workId: null, confidence: 'high', why: 'Different author entirely.' },
    [donorCandidate()],
    ['firstPublished'],
    'https://d',
  );
  assert.equal(outcome.kind, 'none');
});

test('⚠️ a work id the donor never offered is ignored, however confident the model sounds', () => {
  // A model that invents an id would otherwise have values copied from a row
  // nobody shortlisted — the §4.4 failure with no shortlist to blame.
  const outcome = judgedOutcome(
    { verdict: 'same', workId: 999, confidence: 'high', why: 'Certain.' },
    [donorCandidate({ workId: 42 })],
    ['firstPublished'],
    'https://d',
  );
  assert.equal(outcome.kind, 'none');
  if (outcome.kind !== 'none') return;
  assert.match(outcome.why, /not on the shortlist/);
});

test('a confident match with nothing this book still needs writes no run', () => {
  const outcome = judgedOutcome(
    { verdict: 'same', workId: 42, confidence: 'high', why: 'Same book.' },
    [donorCandidate({ details: { description: 'A description.' } })],
    ['firstPublished'], // the donor holds a description; this book never asked for one
    'https://d',
  );
  assert.equal(outcome.kind, 'none');
});

test('the judged run names both halves of its provenance', () => {
  // "donor" alone would lose which model admitted the match; a model name alone
  // would lose that the VALUES came from the donor, not from the web.
  assert.match(DONOR_FUZZY_RUN_MODEL, /^donor\+/);
  assert.match(DONOR_FUZZY_RUN_MODEL, /haiku/, 'the cheap judge is the point of the rung');
});

// ---------------------------------------------------------------------------
// Several donors, asked in order (§4b — owner order 2026-12-08: "books can fill
// details from each other in both directions from any of the shared libraries"
// — "All three")
// ---------------------------------------------------------------------------

const MAIN = 'https://library.heygabi.ai';
const PADHARD = 'https://padhard.heygabi.ai';
const BAMIE = 'https://bamie.heygabi.ai';

/** An injected `ask` that answers per origin and records every call, in order. */
function scriptedAsk(answers: Record<string, DonorAsk>) {
  const calls: { origin: string; wantCandidates: boolean }[] = [];
  const ask = async (origin: string, wantCandidates: boolean): Promise<DonorAsk> => {
    calls.push({ origin, wantCandidates });
    const a = answers[origin];
    if (!a) throw new Error(`scriptedAsk was asked an origin it does not model: ${origin}`);
    return a;
  };
  return { ask, calls };
}

const matched = (workId: number, details: DonorDetailsReply['details']): DonorAsk => ({
  ok: true,
  reply: { matched: true, workId, title: 'Unsouled', details },
});
const noRecord: DonorAsk = { ok: true, reply: { matched: false, details: {} } };

test('two donors: the first fills some fields, the second the rest — and nothing is left for the AI', async () => {
  const { ask, calls } = scriptedAsk({
    [PADHARD]: matched(11, { firstPublished: 2016 }),
    // Bamie ALSO holds a year, and a different one. ⚠️ It must not be used:
    // the order written in wrangler.toml is the precedence.
    [BAMIE]: matched(22, { firstPublished: 1999, description: 'A boy with no future.' }),
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['firstPublished', 'description'], true, ask);

  assert.deepEqual(round.remaining, [], 'nothing left — the sweep skips the AI claim (`remaining.length === 0`)');
  assert.deepEqual(
    round.findings.map((f) => [f.field, f.value.value, f.sourceUrl]),
    [
      ['firstPublished', 2016, `${PADHARD}/work/11`],
      ['description', 'A boy with no future.', `${BAMIE}/work/22`],
    ],
    'each value is from the first donor that had it, and points at ITS donor',
  );
  assert.deepEqual(round.answeredBy.map((a) => [a.origin, a.fields]), [
    [PADHARD, ['firstPublished']],
    [BAMIE, ['description']],
  ]);
  // After an exact match the judge can no longer run, so no shortlist is asked for.
  assert.deepEqual(calls, [
    { origin: PADHARD, wantCandidates: true },
    { origin: BAMIE, wantCandidates: false },
  ]);
});

test('a donor that answers everything means the next one is never asked', async () => {
  const { ask, calls } = scriptedAsk({
    [PADHARD]: matched(11, { firstPublished: 2016, description: 'x' }),
    [BAMIE]: matched(22, {}),
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['firstPublished', 'description'], true, ask);
  assert.deepEqual(round.remaining, []);
  assert.deepEqual(calls.map((c) => c.origin), [PADHARD], 'one fetch, not two');
});

test('the first donor is down, so the second is used', async () => {
  const { ask, calls } = scriptedAsk({
    [PADHARD]: { ok: false, error: 'The operation was aborted due to timeout' },
    [BAMIE]: matched(22, { firstPublished: 2016, description: 'x' }),
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['firstPublished', 'description'], true, ask);
  assert.deepEqual(round.down, [{ origin: PADHARD, error: 'The operation was aborted due to timeout' }]);
  assert.deepEqual(round.remaining, []);
  assert.deepEqual(round.findings.map((f) => f.sourceUrl), [`${BAMIE}/work/22`, `${BAMIE}/work/22`]);
  assert.deepEqual(calls.map((c) => c.origin), [PADHARD, BAMIE]);
});

test('neither donor has the book: everything stays for the AI, and only the FIRST shortlist is kept', async () => {
  const shortlistA = [donorCandidate({ workId: 5, title: 'Unsouled (Cradle #1)' })];
  const { ask, calls } = scriptedAsk({
    [PADHARD]: { ok: true, reply: { matched: false, details: {}, candidates: shortlistA } },
    [BAMIE]: noRecord,
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['firstPublished', 'description'], true, ask);
  assert.deepEqual(round.remaining, ['firstPublished', 'description']);
  assert.deepEqual(round.findings, []);
  assert.equal(round.anyMatched, false);
  assert.deepEqual(round.shortlist, { origin: PADHARD, candidates: shortlistA });
  // ⚠️ With a shortlist already in hand, the second donor is not asked for one
  // — the judge runs at most once per book (§4b).
  assert.deepEqual(calls, [
    { origin: PADHARD, wantCandidates: true },
    { origin: BAMIE, wantCandidates: false },
  ]);
});

test('a single donor is asked exactly as before — once, with candidates iff AI', async () => {
  for (const ai of [true, false]) {
    const { ask, calls } = scriptedAsk({ [MAIN]: noRecord });
    await askDonorsInOrder([MAIN], ['description'], ai, ask);
    assert.deepEqual(calls, [{ origin: MAIN, wantCandidates: ai }]);
  }
});

test('two donors cost ONE more subrequest than one — the fetch — never a second run or judge', () => {
  const one = { ai: true, donor: true, donors: [PADHARD] };
  const two = { ai: true, donor: true, donors: [PADHARD, BAMIE] };
  // ⚠️ A single-URL list prices exactly what the pre-list `{ ai, donor }` did.
  assert.equal(estimateSubrequests(2, one), estimateSubrequests(2, BOTH));
  assert.equal(estimateSubrequests(2, one), 12 + FREE_LADDER_SUBREQUESTS + 6 + 8, '44, as before');
  assert.equal(estimateSubrequests(2, two), 12 + FREE_LADDER_SUBREQUESTS + 7 + 8, '45');
  assert.equal(estimateSubrequests(4, two), 12 + FREE_LADDER_SUBREQUESTS + 7 + 16, '53');
  assert.equal(estimateSubrequests(2, { ai: false, donor: true, donors: [PADHARD] }), 13, 'donor-only, as before');
  assert.equal(estimateSubrequests(2, { ai: false, donor: true, donors: [PADHARD, BAMIE] }), 14);
  // A third donor is not asked, so it is not priced — and not left unpriced.
  assert.equal(MAX_DONORS_ASKED, 2);
  assert.equal(donorsAsked({ ai: true, donor: true, donors: [MAIN, PADHARD, BAMIE] }), 2);
  assert.equal(donorsAsked({ ai: true, donor: false, donors: [] }), 0);
});

test('askDonor: a timeout is "down", not a crash', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
  }) as typeof fetch;
  try {
    const res = await askDonor({ DONOR_TOKEN: 't' }, PADHARD, 'Unsouled', null, false);
    assert.deepEqual(res, { ok: false, error: 'The operation was aborted due to timeout' });
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ── Through the REAL `runDetailsSweep`, with `fetch` stubbed ────────────────
//
// `fakeQueueDb` answers the queue reads; the first WRITE a tick attempts is
// trapped and surfaces in `skipped` as `#1: write reached: <sql>`. In AI mode
// with no donor answer, that first write is `claimRun`'s `closeStaleRuns`
// (`UPDATE research_run … status = 'error'`) — which is how these tests prove
// the AI path was reached, and that no donor run was written, with no database.

/**
 * One eligible book that owes ONLY its description — one field, so the plan is
 * an ordinary in-budget tick (41 with two donors) and `skipped` carries no
 * over-budget line to step around.
 */
function eligibleQueueDb(): unknown {
  const queue = fakeQueueDb({
    works: [
      {
        id: 1,
        title: 'Unsouled',
        authors: 'Will Wight',
        series: 'Cradle',
        series_index_sort: 1,
        series_index_display: null,
        first_published: 2016,
        description: null,
        verdicts: null,
      },
    ],
    times: [],
    doneRuns: [],
  }) as { prepare(sql: string): unknown };
  return {
    prepare(sql: string) {
      if (/^\s*(UPDATE|INSERT|DELETE)/i.test(sql)) {
        const trap = () => {
          throw new Error(`write reached: ${sql.trim().split(/\s+/).slice(0, 2).join(' ')}`);
        };
        const stmt = { bind: () => stmt, run: trap, all: trap, first: trap };
        return stmt;
      }
      return queue.prepare(sql);
    },
  };
}

/** Stub `fetch`; answer per host; record every URL asked. Anything else throws. */
async function withDonors(
  answers: Record<string, (() => Response) | 'timeout'>,
  body: (asked: string[]) => Promise<void>,
): Promise<void> {
  const asked: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    const answer = answers[new URL(url).origin];
    if (answer === 'timeout') {
      throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    }
    if (!answer) throw new Error(`unexpected fetch: ${url}`);
    return answer();
  }) as typeof fetch;
  try {
    await body(asked);
  } finally {
    globalThis.fetch = realFetch;
  }
}

const json = (reply: DonorDetailsReply) => () =>
  new Response(JSON.stringify(reply), { status: 200, headers: { 'content-type': 'application/json' } });

function sweepEnv(donorUrl: string, siteOrigin: string): Env {
  return {
    ANTHROPIC_API_KEY: 'set',
    DONOR_TOKEN: 'set',
    DONOR_URL: donorUrl,
    SITE_ORIGIN: siteOrigin,
    DB: eligibleQueueDb(),
  } as unknown as Env;
}

// `closeStaleRuns` is claimRun's first statement; a donor run would be `INSERT INTO`.
const AI_CLAIM_REACHED = /^#1: write reached: UPDATE research_run$/;

test('E2E: a single DONOR_URL is unchanged — one ask, the same URL, the same skipped line', async () => {
  await withDonors({ [PADHARD]: () => new Response('nope', { status: 503 }) }, async (asked) => {
    const result = await runDetailsSweep(sweepEnv(PADHARD, MAIN));
    // The exact pre-list URL: one donor, candidates=1 because AI is possible.
    assert.equal(asked.length, 1);
    assert.equal(new URL(asked[0] ?? '').origin, PADHARD);
    assert.equal(asked[0], donorAskUrl(PADHARD, 'Unsouled', 'Will Wight', true));
    // The exact pre-list line, then the AI claim.
    assert.equal(result.skipped[0], '#1 donor: donor answered 503');
    assert.match(result.skipped[1] ?? '', AI_CLAIM_REACHED);
    assert.equal(result.skipped.length, 2);
  });
});

test('E2E: the first donor times out, so the second is asked — then the AI, as neither answered', async () => {
  await withDonors(
    { [PADHARD]: 'timeout', [BAMIE]: json({ matched: false, details: {} }) },
    async (asked) => {
      const result = await runDetailsSweep(sweepEnv(`${PADHARD},${BAMIE}`, MAIN));
      assert.deepEqual(asked.map((u) => new URL(u).origin), [PADHARD, BAMIE]);
      assert.equal(
        result.skipped[0],
        '#1 donor padhard.heygabi.ai: The operation was aborted due to timeout',
        'with several donors, the down one is NAMED',
      );
      assert.match(result.skipped[1] ?? '', AI_CLAIM_REACHED);
    },
  );
});

test('E2E: neither donor has the book, so the AI is asked as today', async () => {
  await withDonors(
    {
      [PADHARD]: json({ matched: false, details: {} }),
      [BAMIE]: json({ matched: false, details: {} }),
    },
    async (asked) => {
      const result = await runDetailsSweep(sweepEnv(`${PADHARD},${BAMIE}`, MAIN));
      assert.deepEqual(asked.map((u) => new URL(u).origin), [PADHARD, BAMIE]);
      // No shortlist came back from the first, so the second was asked for one too.
      assert.ok(asked.every((u) => new URL(u).searchParams.get('candidates') === '1'));
      assert.deepEqual(result.skipped.length, 1);
      assert.match(result.skipped[0] ?? '', AI_CLAIM_REACHED, 'the AI claim was the next thing attempted');
      assert.equal(result.judged, 0, 'no shortlist, no judge');
    },
  );
});

test("E2E: the instance's own SITE_ORIGIN is never asked, and the list says why it was skipped", async () => {
  await withDonors({ [PADHARD]: json({ matched: false, details: {} }) }, async (asked) => {
    const result = await runDetailsSweep(sweepEnv(`${MAIN},${PADHARD}`, MAIN));
    assert.deepEqual(asked.map((u) => new URL(u).origin), [PADHARD], 'main never asks main');
    assert.equal(result.skipped[0], `DONOR_URL entry "${MAIN}" ignored: this instance itself`);
    // One donor actually asked, so its lines are the single-donor shape.
    assert.match(result.skipped[1] ?? '', AI_CLAIM_REACHED);
  });
});

test('E2E: a garbage DONOR_URL is cleaned — each real donor asked once, the rest named', async () => {
  await withDonors({ [PADHARD]: json({ matched: false, details: {} }) }, async (asked) => {
    const result = await runDetailsSweep(
      sweepEnv(` , http://${new URL(BAMIE).host}, ${PADHARD}/,${PADHARD}`, MAIN),
    );
    assert.deepEqual(asked.map((u) => new URL(u).origin), [PADHARD]);
    assert.deepEqual(result.skipped.slice(0, 2), [
      `DONOR_URL entry "http://bamie.heygabi.ai" ignored: not https`,
      `DONOR_URL entry "${PADHARD}" ignored: duplicate`,
    ]);
  });
});

test('E2E: a DONOR_URL that parses to nothing is no donor — the gate GABI uses agrees', () => {
  const env = { DONOR_TOKEN: 't', DONOR_URL: 'http://padhard.heygabi.ai, ,', SITE_ORIGIN: MAIN };
  assert.deepEqual(sweepMode(env), { ai: false, donor: false, donors: [] });
  const self = { DONOR_TOKEN: 't', DONOR_URL: MAIN, SITE_ORIGIN: MAIN };
  assert.equal(sweepMode(self).donor, false);
});

test('one configured donor: the run sentences are the pre-list ones, byte for byte', () => {
  const reply: DonorDetailsReply = { matched: true, workId: 7, title: 'Unsouled', details: {} };
  assert.equal(
    donorCopySentence([{ origin: MAIN, reply, fields: ['description'] }], 1, 'x'),
    'Copied from the donor library (its "Unsouled", work #7).',
  );
  assert.equal(
    donorNothingSentence([{ origin: MAIN, reply: { matched: false, details: {} } }], 1),
    'The donor library has no record of this book.',
  );
  assert.equal(
    donorNothingSentence([{ origin: MAIN, reply }], 1),
    'The donor library has this book but none of the details it is missing.',
  );
});

test('a two-donor list names WHICH library, even when only one answered', () => {
  const reply: DonorDetailsReply = { matched: true, workId: 7, title: 'Unsouled', details: {} };
  assert.equal(
    donorCopySentence([{ origin: BAMIE, reply, fields: ['description'] }], 2, 'x'),
    'Copied from the donor library bamie.heygabi.ai (its "Unsouled", work #7).',
  );
  assert.equal(
    donorCopySentence(
      [
        { origin: PADHARD, reply, fields: ['firstPublished'] },
        { origin: BAMIE, reply: { ...reply, workId: 9 }, fields: ['description'] },
      ],
      2,
      'x',
    ),
    'Copied from 2 donor libraries, each filling only what the one before it could not: ' +
      'padhard.heygabi.ai (its "Unsouled", work #7) — firstPublished; ' +
      'bamie.heygabi.ai (its "Unsouled", work #9) — description.',
  );
  assert.equal(
    donorNothingSentence([{ origin: PADHARD, reply: { matched: false, details: {} } }], 2),
    'padhard.heygabi.ai: The donor library has no record of this book.',
  );
});

test("⚠️ a series NAME and a volume NUMBER never come from two libraries that disagree", async () => {
  // Padhard files it under "Cradle" but has no number; bamie has a number — for
  // a series it calls something else. Pairing them would auto-apply a number
  // that belongs to a different series.
  const { ask } = scriptedAsk({
    [PADHARD]: matched(11, { series: 'Cradle' }),
    [BAMIE]: matched(22, { series: 'Cradle Saga', seriesIndex: 3, description: 'd' }),
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['series', 'seriesIndex', 'description'], true, ask);
  assert.deepEqual(
    round.findings.map((f) => [f.field, f.sourceUrl]),
    [
      ['series', `${PADHARD}/work/11`],
      ['description', `${BAMIE}/work/22`],
    ],
    'bamie still donates what does not depend on the series',
  );
  assert.deepEqual(round.withheld, [{ origin: BAMIE, fields: ['seriesIndex'] }]);
  assert.deepEqual(round.remaining, ['seriesIndex'], 'left open for the AI, not guessed');
});

test('…and when the two libraries AGREE on the series, the number is taken (case and spacing folded)', async () => {
  const { ask } = scriptedAsk({
    [PADHARD]: matched(11, { series: 'Cradle' }),
    [BAMIE]: matched(22, { series: '  cradle ', seriesIndex: 3 }),
  });
  const round = await askDonorsInOrder([PADHARD, BAMIE], ['series', 'seriesIndex'], true, ask);
  assert.deepEqual(round.remaining, []);
  assert.deepEqual(round.withheld, []);
  assert.deepEqual(round.findings.map((f) => [f.field, f.value.value]), [
    ['series', 'Cradle'],
    ['seriesIndex', 3],
  ]);
});
