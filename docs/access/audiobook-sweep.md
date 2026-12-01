# Operating the audiobook association sweep

> 🔴 **2026-12-01 — some of this page is superseded by
> [`../info/series-formats-and-audiobooks.md` §4.14](../info/series-formats-and-audiobooks.md):**
> no run sends a conditional GET any more (so `force` does nothing and
> `skipped: unchanged` cannot occur), the series half has its own switch
> `AUDIOBOOK_SERIES_MODE`, there are seven guards with three admin overrides, the
> snapshot is written only by a successful full run, and `/api/health` has
> `fullTick` for "has it stopped?". The flip and the rollback are there too. §1, §3,
> §6 and §7 below are corrected; the dated measurements are left as they were taken.

> **Audience:** Claude sessions first, the owner second.
> **Status:** ✅ TRACKED. **Last verified: 2026-09-07 18:03 UTC
> (W16-LIB-SNAP)** — §2's `snapshotAgeHours` paragraph was **WRONG and is
> corrected**: it said *"expect it under ~8"* off a premise (*"the sibling
> pipeline commits ≈3×/day"*) that was never measured and is false — the real
> figure is **0.73 publishes/day, median gap 14.8 h, p90 69.3 h**. `/api/health`
> was read on **both** hosts that minute and **the sweep has not stopped**:
> `lastRunAt 2026-09-07 16:23:15` on both, `cronPlanTicks 8` on both, which is
> **every scheduled tick since the feature landed, none missed**. ⚠️ **NOT
> re-measured 2026-09-07 18:03:** everything else on this page — §4/§4a's
> script-vs-route figures, the admin route, the on-add hook. No `wrangler tail`
> was run and no D1 was queried; the whole finding is `/api/health`, the live
> CSV's headers, and `audiobook_catalog`'s git log.
>
> Previously **2026-09-07** — §4's SCRIPT figures
> were re-measured that day by a dry run and then a `--commit` on **both**
> instances, cross-checked against `/api/health` on both hosts. ⚠️ **NOT
> re-measured 2026-09-07:** §4a (series volumes — that script was not run at
> all), §6's gate counters beyond the raw `/api/health` read (MAIN and padhard
> both `planTicks` 8 / `cronPlanTicks` 8 / `seriesVolumeTicks` 7 / `divergences`
> null), and the **route** half of §4 — no `force`d admin dry run was made,
> because that needs an owner bearer token.
>
> Previously **2026-09-06** — the §6 gate counters, the shadow-fetch change and
> the `force` flag were measured live on both hosts that day (see the ✅ block
> below and `docs/deploys.log`). ⚠️ **NOT re-measured on 2026-09-06:** the
> §4/§4a script-vs-route figures, which were then still the 2026-09-05 readings.
>
> The paragraph below is the 2026-09-05 record: measured that day, after
> the series-volume half landed (deploy pair MAIN `6ed4a22b` / friend
> `c57c5173`): both hosts answer `200` on `/api/health` with
> `detail.audiobookSweep.mode = "shadow"` and the new `seriesVolumes`
> sub-object; the admin route answers **401** unauthenticated on both; and the
> script-vs-route parity was re-measured on both instances for the new half
> (§4a).
>
> 🔴 **CORRECTED: the cron HAS fired.** This header previously said *"no
> `audiobook_sweep_run` row exists yet on either instance"*. Measured
> 2026-09-06 05:07 UTC: **MAIN `lastRunAt 04:23:18`, padhard `04:23:12`, both
> `trigger: cron`, `state: shadow`.** The four-hourly tick is real and the
> shadow-tick count toward the ≥42 gate has started on both.
>
> ⚠️ **STILL NOT measured:** the on-add hook has not been seen to fire, the
> admin route has never been called with a real bearer (401 is as far as an
> agent may go), and **no run row carrying the new `seriesVolumes` sub-object
> exists yet** — every row today predates the deploy, so the key reads
> `lastRun: null`. ~~The first tick after `08:23` UTC is what fills it.~~
>
> 🔴 **CORRECTED 2026-09-06 ~14:20 UTC (W10-LIB-FLIP): the `08:23` tick did NOT
> fill it, and neither did `12:23` — both `304`'d.** A `304` returns at
> `audiobook-sweep-run.ts:430-442`, upstream of the series-volume block, so
> **only a tick that gets a 200 computes that half at all.** Three run rows
> exist per instance; one computed a plan; none has ever carried
> `seriesVolumes`. **A flip to `enforce` was refused on this reading** — §6 and
> [`../TODO.md`](../TODO.md) carry the whole measurement.
>
> ✅ **FIXED 2026-09-06 (W10-SWEEP-EVIDENCE), commit `c19fbbf`.** Three changes,
> all in §2, §3 and §6 below:
>
> | | |
> |---|---|
> | **Shadow fetches unconditionally** | a full-scope `shadow` tick sends no `If-None-Match`, so it cannot be `304`'d and always computes **both** halves. `enforce` and `off` keep the conditional GET and the short-circuit; so does the on-add hook |
> | **`force` on the admin route** | `{"dryRun":true,"force":true}` skips `If-None-Match`, so the rehearsal §3 calls *"the instrument"* always returns a plan |
> | **Gate counters on `/api/health`** | `audiobookSweep.gate` — `required`, `planTicks`, `seriesVolumeTicks`, `cronPlanTicks`, `divergences`. The page now answers *"can we flip?"* without a `wrangler d1 execute` |
>
> **No migration**, no mode change: both instances stay `shadow`.
>
> **Why it works this way** is [`../info/series-formats-and-audiobooks.md`
> §4.12](../info/series-formats-and-audiobooks.md); the design of record is
> `catalog-platform/docs/info/audiobook-association-route.md`. This file is the
> *how*, and it does not repeat either.

**What it is:** *"do we own this on audio?"*, answered on a clock and on every
book somebody adds, instead of only when the audiobook pipeline next runs.
Two instances, one shared audio pool, one codebase.

⚠️ **Since 2026-09-05 one tick does TWO things.** The same four-hourly
invocation, from the same fetched CSV, also plans `series_volume` /
`series_check` — what `npm run backfill:series-volumes` writes. Since 2026-12-01
that half has its **own** switch, `AUDIOBOOK_SERIES_MODE`. Why:
[`../info/series-formats-and-audiobooks.md` §4.13 and §4.14](../info/series-formats-and-audiobooks.md).

---

## 1. 🔴 It is in SHADOW. It writes nothing.

Today the cron and the on-add hook compute the whole plan and record its counts,
and **STEP 11 of the audiobook pipeline is still doing all the writing** exactly
as it did before. Nothing about the catalogue's behaviour has changed.

`AUDIOBOOK_SWEEP_MODE`, in **both** `[vars]` blocks of
`apps/worker/wrangler.toml`:

| Value | What runs |
|---|---|
| `off` | nothing. No fetch, no run row, no cost |
| **`shadow`** ← today | **both** plans are computed and their COUNTS recorded in `audiobook_sweep_run.detail_json` (`plan` and `seriesVolumes`). **Nothing is written to the holding tables, nor to `series_volume`/`series_check`.** 🔴 **Since 2026-09-06 a full-scope shadow tick fetches UNCONDITIONALLY** — no `If-None-Match`, so it cannot be `304`'d into computing nothing (§6, §7) |
| `enforce` | the cron writes the holdings; the on-add hook goes live. Fetches unconditionally too, since 2026-12-01: a CSV that did not change says nothing about our own edits |

🔴 **`AUDIOBOOK_SERIES_MODE` decides the series half**, with the same three values,
in both `[vars]` blocks (`"shadow"` today). It is capped by the switch above, and
`/api/health` reports what it comes to under `seriesVolumes.mode`.

⚠️ **It fails CLOSED.** Unset, blank, misspelt, `"on"`, `"true"` — every one of
them resolves to `off`. That is the opposite of `BILLING_POLICY` a few lines
above it in the same file, and deliberately so: billing's worst case is spending
4¢, and this switch's worst case is the stale sweep marking every holding in the
catalog stale on both instances at once.

---

## 2. Is it working? — one curl, no sign-in

```bash
curl -s https://library.heygabi.ai/api/health
curl -s https://padhard.heygabi.ai/api/health
```

Read `detail.audiobookSweep`:

```jsonc
{
  "mode": "shadow",          // the RESOLVED value, not the raw var
  "lastRunAt": null,         // null = it has NEVER run here
  "lastFinishedAt": null,    // set but state 'running' = a cancelled invocation
  "trigger": null,           // cron | on-add | admin — which door fired
  "state": null,             // applied | shadow | in-sync | skipped | failed
  "detail": null,            // 'unchanged' | 'drift' | 'empty snapshot' | 'empty-read' | 'mode off'
  "snapshotRows": null,      // rows PARSED from the CSV, never content-length
  "snapshotAgeHours": null,  // how stale our picture of the sibling catalog is
  "editionsLive": 127,
  "rungsLive": 190,
  "seriesCanonEntries": 6,
  "seriesVolumes": {          // the OTHER half of the same tick
    "lastRun": null,          // what the last tick RECORDED, verbatim — see below
    "volumesLive": 159,       // rows in `series_volume` that are not stale
    "seriesChecked": 84       // rows in `series_check`
  },
  "gate": {                   // 🔴 the ENFORCE gate, counted — added 2026-09-06
    "required": 42,           // the constant, so nobody has to remember it
    "planTicks": 5,           // shadow ticks that computed a HOLDINGS plan, ever
    "seriesVolumeTicks": 5,   // of those, the ones that also planned series volumes
    "cronPlanTicks": 4,       // the subset the four-hourly clock produced
    "divergences": null       // ⚠️ NOT MEASURED. Never read this as zero
  }
}
```

⚠️ **`gate` is the ONLY field here that is not about the latest run.** Everything
above it reads one row — which is why one `304` used to hide every plan behind
it, and why the 2026-09-06 flip attempt had to go to two production databases
with a `wrangler d1 execute` to find out how much evidence existed. These five
numbers are an aggregate over the whole `audiobook_sweep_run` table.

| Field | Reads as |
|---|---|
| `planTicks` | shadow ticks whose row carries a `plan` object. ⚠️ A row is not evidence — a `304` tick is a row and counts for nothing |
| `seriesVolumeTicks` | of those, the ones carrying `seriesVolumes.planned`. **Separate on purpose:** each half has its own switch (2026-12-01), and evidence for one is not evidence for the other. Every row before 2026-09-05 has no `seriesVolumes` key at all, and a scoped on-add run declines that half by design |
| `cronPlanTicks` | the same count restricted to `trigger = 'cron'`. **This is the number the gate's "42" was written about** — forty `force`d admin runs in an afternoon are forty readings of one CSV, not a week of evidence |
| `divergences` | 🔴 **always `null`, and `null` means NOT MEASURED — never zero.** Nothing in the Worker can compute it: a divergence is the ROUTE's plan disagreeing with the SCRIPT's (§4, §4a), and the Worker has never seen the script's side. It is a person's comparison and it stays one. The key is published rather than omitted so a reader counting to 42 is told, in the same object, that the third condition is not machine-checked |

⚠️ **All four go `null` — not `0` — on an unmigrated or unreachable database.**
*"The table is not there"* and *"42 are required and none have happened"* are
different facts, and a zero would read as the second while meaning the first.

⚠️ **`seriesVolumes.lastRun` keeps three silences apart, and they are not
interchangeable:**

| It reads | It means |
|---|---|
| `null` | the tick never got that far. ~~🔴 **In practice the cause is almost always a `304`**~~ ✅ **No longer, in shadow: a full-scope shadow tick cannot BE `304`'d since 2026-09-06** (`c19fbbf`), so this silence in shadow now means mode `off`, a refused fetch or a failed guard. It is still the `304` answer under **`enforce`**, and under the **on-add hook in any mode** — both keep the conditional GET, and both return at `audiobook-sweep-run.ts`'s 304 branch ~75 lines before the series-volume block. Read `state` in the same breath as this field or you will misdiagnose it. **Also what a run row written BEFORE 2026-09-05 says**, because the field did not exist (such a row has **no key at all**, where a 304 row carries an explicit `"seriesVolumes":null` — that is how you tell the two bundles apart in the data) |
| `{ "planned": null, "written": null, "detail": "scoped run …" }` | the **on-add hook** fired and deliberately declined this half. Guard 3: a run that looked at one book has not consulted a source about the rest of the catalogue. The cron owns it |
| `{ "planned": {…}, "written": null, "detail": null }` | **shadow, working correctly** |
| `{ "planned": {…}, "written": 329 }` | enforce, applied |
| `{ … "detail": "series volumes failed: …" }` | this half failed and the holdings half did **not**. The two share a tick, not a fate |

`planned` carries `seriesCount`, `found`, `notFound`, `volumeUpserts`,
`checkUpserts`, `newVolumes`, `manualSkipped` and `statements` — exactly the
numbers the script's dry run prints, which is what makes §4a a comparison
somebody can actually do. 🔴 **Counts only, never a series name**: this route is
unauthenticated on purpose.

⚠️ **The five silences are NOT interchangeable, which is why `detail` exists.**
A refused fetch, a `304`, an in-sync catalogue, a switch left off and a sweep
that never fired all look identical from the holding table.

| You see | It means | Do |
|---|---|---|
| `lastRunAt: null` | it has never run **here** | check the cron is registered (§5) and wait for `:23` |
| `state: "shadow"` | working, writing nothing | this is the expected state today |
| `state: "shadow"`, `detail: "… (unchanged-replayed)"` | a shadow tick fetched the body unconditionally and it had **not changed** since last time. It computed the whole plan anyway | nothing. **It counts toward the gate** — the planner really ran over the really-live CSV. ⚠️ It is deliberately NOT `unchanged`: the two words are opposite facts about the same quiet input, one meaning *"nothing was computed"* and this one meaning *"everything was"*. A replay does not re-stamp the snapshot, so `snapshotAgeHours` keeps climbing and keeps meaning something |
| `state: "skipped"`, `detail: "unchanged"` | a `304` — the CSV has not changed. ⚠️ Since 2026-09-06 this can only be an **`enforce`/`off`** tick or the **on-add hook**; a full-scope shadow tick no longer sends `If-None-Match` | nothing. This is healthy |
| `state: "failed"`, `detail: "drift: 900 rows against 1000 last time (cap 3%)"` | the fetch came back short | look at `https://audiobooks.heygabi.ai/catalog.csv` before touching anything. **Nothing was written** |
| `state: "failed"`, `detail: "empty snapshot"` | the body parsed to zero rows | same. A Pages deploy mid-flight is the usual cause; the next tick heals it |
| `state: "failed"`, `detail: "empty-read"` | D1 returned zero WORKS | this is the phase-0 wrangler bug in Worker form. **Nothing was written**; the next tick heals it |
| `state: "running"` with an old `lastRunAt` and `lastFinishedAt: null` | an invocation was cancelled | not seen yet. Would mean the work outlived its `waitUntil` |
| `seriesCanonEntries` suddenly 0 or much lower | the DEPLOY shipped an empty series canon | rebuild and redeploy; until then every affected rung renders `AUDIO?` |

### 🔴 `snapshotAgeHours` measures the SIBLING PIPELINE, not this sweep

🔴 **CORRECTED 2026-09-07 (W16-LIB-SNAP). This paragraph used to say "Expect it
under ~8 … Twenty-four-plus means either the CSV has genuinely not changed or the
sweep has stopped." Both halves were wrong, and the second one is the one that
wastes a session.** The `~8` was derived from *"the sibling pipeline commits
≈3×/day and the cron reads every 4 hours"*, and **that premise has never been
true**. Measured 2026-09-07 over `audiobook_catalog`'s own git history of
`site/catalog.csv` (52.3 days, 2026-07-16 → 2026-09-04, 38 commits that changed
the bytes):

| | |
|---|---|
| publishes per day | **0.73** — not 3 |
| gap between publishes, median | **14.8 h** |
| p75 / p90 / max | **38.6 h / 69.3 h / 299 h** (12.5 days) |
| gaps over 8 h | **22 of 37** — the old sentence was violated 59% of the time |
| gaps over 24 h | **15 of 37** |

**What the number actually is.** `fetched_at` is written at
`audiobook-sweep-run.ts:656-658` **only when the fetch was NOT a replay** — i.e.
only when the body's etag or row count differed from the stored snapshot (or
there was no snapshot at all). So `snapshotAgeHours` is *"how long since the
sibling catalog last **changed**"*, floored at the first tick this instance ever
ran. **It is not, and has never been, a measurement of whether the sweep is
running.** ⚠️ It did not change meaning on 2026-09-06 either: before that, a
quiet CSV `304`'d and returned above the snapshot write; after it, a quiet CSV
replays and skips the snapshot write. Same silence, different door.

**So expect it to spend most of its life between 12 h and 48 h, and to reach ~70 h
routinely.** The honest alarm threshold is the observed max plus headroom —
**call it 14 days (336 h)**, not 8 hours and not 24.

🔴 **To ask "has the sweep stopped?", read `lastRunAt` and `gate.cronPlanTicks`
instead** — those are the only two fields on this route that answer it:

```bash
curl -sS -D /dev/null -A "Mozilla/5.0 estate-check" \
  "https://library.heygabi.ai/api/health?cb=$RANDOM" \
  | jq '.detail.audiobookSweep | {lastRunAt, state, detail, snapshotAgeHours, gate}'
```

`lastRunAt` within the last **4 h** means the cron fired on schedule.
`cronPlanTicks` should equal the number of `:23`-on-a-multiple-of-4 UTC ticks
since 2026-09-06 04:23, plus nothing — a shortfall is a missed tick and a real
finding.

**✅ Measured 2026-09-07 18:03 UTC — the sweep is HEALTHY on both instances and
the 37.7 h is the sibling pipeline being quiet:**

| | MAIN | padhard |
|---|---|---|
| `lastRunAt` (UTC) | `2026-09-07 16:23:15` | `2026-09-07 16:23:15` |
| `state` / `detail` | `shadow` / `shadow — nothing written (unchanged-replayed)` | identical |
| `snapshotFetchedAt` | `2026-09-06 04:23:19` | `2026-09-06 04:23:13` |
| `snapshotAgeHours` | **37.7** | **37.7** |
| `snapshotRows` | 1089 | 1089 |
| `gate.cronPlanTicks` / `seriesVolumeTicks` | 8 / 7 | 8 / 7 |

🔴 **`cronPlanTicks: 8` is the proof that NOTHING stopped, and the arithmetic is
exact:** one plan-bearing tick on 2026-09-06 `04:23` (the first ever — no stored
etag, so it fetched a 200), then `c19fbbf` deployed 2026-09-06 ~14:50 UTC, then
**seven** ticks at `16:23`, `20:23`, `00:23`, `04:23`, `08:23`, `12:23`, `16:23`.
1 + 7 = 8, with **zero missed**. `seriesVolumeTicks: 7` is the same seven, the
2026-09-06 `04:23` row predating the series-volume bundle.

**And the upstream really is quiet, measured the same hour:**
`https://audiobooks.heygabi.ai/catalog.csv` answers `200` with
`ETag: "4d4d09ade4b45fb1baa48ab7880b7a34"` and `Content-Length: 1414828`; the last
commit that changed `audiobook_catalog/site/catalog.csv` is **`f78dede`,
2026-09-04 23:26:45 UTC** — ⚠️ **three days before the snapshot was even taken**,
which is why the age has climbed uninterrupted. (The live body is 1,090 bytes
shorter than the file on disk: 1089 records + header, CRLF on disk and LF on the
wire. That is the equality §8 relies on, not a difference.)

⚠️ **Why a replay does not re-stamp the snapshot — unchanged, and still the right
call.** A shadow tick fetches the body every four hours whether or not it changed,
so re-stamping `fetched_at` on every one of them would peg this number near zero
forever and destroy the only signal that says the sibling pipeline has died.
**A replay therefore does not write the snapshot at all** (`etag` and `row_count`
are identical by definition; `fetched_at` is the whole point), which is why
`unchanged-replayed` and a climbing age appear together and are not a
contradiction. The cost of that choice is the ambiguity this section exists to
resolve — see [`../KNOWN_ISSUES.md`](../KNOWN_ISSUES.md) **KI-19**.

---

## 3. Run it now, or rehearse it — the admin route

Both need an **owner or admin** Firebase ID token (`manageUsers`). A member,
contributor or moderator gets a worded 403 naming the role and the way out; a
`pending` account gets a different sentence, because its fix is different.

```bash
# 🔴 Rehearse — THE ONE TO USE. Computes the whole plan, writes NOTHING,
# whatever the mode is, and `force` guarantees a plan comes back.
curl -s -X POST https://library.heygabi.ai/api/admin/audiobooks/sweep \
  -H "Authorization: Bearer $ID_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"dryRun":true,"force":true}'

# What did the last run decide?
curl -s https://library.heygabi.ai/api/admin/audiobooks/sweep \
  -H "Authorization: Bearer $ID_TOKEN"
```

**`force` no longer does anything** (2026-12-01): no run sends `If-None-Match`, so
`{"dryRun":true}` alone always returns a plan. It is still accepted.

🔴 **Three overrides, each for one run and one guard:** `{"allowStale":true}`,
`{"acceptRows":<n>}`, `{"acceptWorks":<n>}`. The refused run's `detail` names the one
it needs and the number. Add `"dryRun":true` to rehearse it first.

⚠️ **Only an explicit `true` is a dry run.** `{"dryRun":"false"}` is a REAL run —
the parse is strict on purpose, because the dangerous direction is a rehearsal
that turns out to have written. **`force` is parsed exactly as strictly**, for
the opposite reason: `"force":"true"` quietly meaning `false` sends you back to
the `plan: null` the flag exists to end.

⚠️ **Only `dryRun` decides whether anything is written.** Any body without it, in
`enforce` mode, is a **real sweep**.

⚠️ **A refused sweep answers `200`, with the reason in words under `says`.** The
REQUEST succeeded; the sweep refused. An HTTP error would put *"the fetch came
back with 40 rows"* and *"the route is broken"* in one bucket, which is the
distinction the run rows exist to keep.

⚠️ Getting the token: it is a Firebase ID token for an `OWNER_EMAILS` address —
the same one the app sends on every `/api/*` call. Read it out of a signed-in
browser's devtools (Network → any `/api/` request → `Authorization`), or from
`localStorage`. It expires in an hour.

**There is deliberately no button anywhere for this.** Not rendering a control
somebody cannot use is the estate rule, and a curl-only surface is the honest
form of it while the whole feature is in shadow.

---

## 4. The instrument that decides the flip — the script beside the route

```bash
npm run backfill:audiobooks -- --remote            # MAIN, dry by default
npm run backfill:audiobooks -- --remote --friend   # padhard
```

🔴 **Never pass `--commit` to compare.** The dry run prints everything the gate
needs.

**Compare against the route's recorded plan** (`detail_json.plan` on the run row,
or the `plan` object the admin `POST` returns):

| Script line | Route field |
|---|---|
| `N work(s) in the REMOTE database` | `plan.workCount` |
| `N audiobook row(s) read from …` | `plan.audiobookCount` |
| `matched an audiobook N` | `plan.matched` |
| `audio editions written N` | `plan.editionUpserts` |
| the rung table's row count | `plan.seriesWithRungs` |
| `N statement(s) to run` | `editionUpserts + editionStales + rungUpserts + rungStales` |

**Measured 2026-09-06, both plans byte-identical on both instances:**

| | MAIN | padhard |
|---|---|---|
| works / audiobook rows | 411 / 1089 | 677 / 1089 |
| matched | 122 | 119 |
| edition upserts / stales | 127 / 0 | 123 / 0 |
| ~~rung upserts / stales~~ | ~~190 / 0~~ | ~~140 / 0~~ |
| ~~statements~~ | ~~317~~ | ~~263~~ |

🔴 **RE-MEASURED 2026-09-07 (script only — the route side was NOT re-read).
Only the RUNG rows moved; everything above them is unchanged:**

| | MAIN | padhard |
|---|---|---|
| works / audiobook rows | 411 / 1089 | 677 / 1089 |
| matched | 122 | 119 |
| edition upserts / stales | 127 / 0 | 123 / 0 |
| **rung upserts / stales** | **197 / 0** | **149 / 0** |
| **statements** | **324** | **272** |

⚠️ **+7 and +9 rungs is NOT a divergence — it is the catalogue, not the
planner.** Every other figure is identical to the 2026-09-06 reading, every rung
printed **`0 new`**, and `/api/health` already reported `rungsLive` **197** and
**149** *before* the run — so the database and the plan moved together and the
script is agreeing with a catalogue that grew. Rungs are per-**series**, so
series names filled onto existing works between the two readings is the shape
that fits; ⚠️ that last clause is inference, not measurement. Full record:
[`../DONE.md`](../DONE.md), *"the audiobook link sweep RE-RUN on both instances
after the bulk import"* (2026-09-07).

🔴 **A `--commit` pair was run that day and it wrote nothing new**, which is the
useful fact for anyone reading this table: the script's own readback afterwards
was MAIN *"127 live edition(s) of 128 row(s) across 123 work(s) … 197 live audio
rung(s) of 213"* and padhard *"123 live edition(s) of 123 row(s) across 119
work(s) … 149 live audio rung(s) of 149"* — identical to `/api/health` taken
before it. STEP 11 of the audiobook pipeline is keeping the links current while
this sweep sits in `shadow`.

### 4a. The OTHER half — `series_volume`, the same comparison

```bash
npm run backfill:series-volumes -- --remote            # MAIN, dry by default
npm run backfill:series-volumes -- --remote --friend   # padhard
```

| Script line | Route field (`seriesVolumes.planned`) |
|---|---|
| `N series in the REMOTE database` | `seriesCount` |
| `the sibling catalog knows  N` | `found` |
| `never heard of it          N` | `notFound` |
| `N volume(s) this run has not seen before` | `newVolumes` |
| `N statement(s)` — ⚠️ **minus the Open Library rung's** | `statements` |

🔴 **The script counts MORE statements than the route plans, and that is
correct.** Rung 2 (Open Library) is script-only: one serial HTTP call per work
carrying an OL id is a cron tick's whole subrequest budget. Subtract the lines
under `open library:` before comparing, and expect the OL half to wobble between
runs — it is a live third-party fetch.

**Measured 2026-09-05, script and route identical on both instances:**

| | MAIN | padhard |
|---|---|---|
| series | 139 | 313 |
| knows / never heard of | 32 / 107 | 44 / 269 |
| volume upserts / check upserts | 190 / 139 | 140 / 313 |
| statements (rung 1) | 329 | 453 |
| volumes not seen before | 69 | 140 |

🔴 **What those numbers say about the tables today:** `/api/health` reports
**MAIN 159 volumes / 84 series checked** and **padhard 0 / 0**. padhard's
`series_volume` has never been written at all — nobody was running the script on
her instance — which is the size of what enforcing this half would land.

---

⚠️ **A divergence is most likely the series-canon skew.** The route's canon is as
fresh as the last DEPLOY; the script's is as fresh as the last `git pull` of
`catalog-platform`. When they disagree the ROUTE is the stale one, and the fix is
a rebuild-and-deploy, not a code change. Diagnose it; never wave it through.

---

## 5. The crons

```toml
[triggers]              crons = ["7 * * * *", "23 */4 * * *"]
[env.friend.triggers]   crons = ["7 * * * *", "23 */4 * * *"]
```

`23 */4 * * *` — 00:23, 04:23, 08:23 … **UTC**. Six ticks a day against a CSV
that changes about three times.

⚠️ **Both blocks carry the SAME strings, deliberately.** `scheduled()` dispatches
on the string and an unrecognised cron does *nothing*, so a different minute in
the friend block would silently disable HER sweep while the file still looked
configured. `apps/worker/src/lib/audiobook-cron.test.ts` reads the toml and fails
if either block loses either string, or if the two blocks disagree.

⚠️ **A registered trigger is not a working one.** `wrangler deploy` printing
`schedule: 23 */4 * * *` proves it is registered and nothing more. **The proof is
a row:**

```bash
npx wrangler d1 execute library-catalog --remote --config apps/worker/wrangler.toml \
  --command "SELECT id, trigger, started_at, finished_at, state, detail_json
               FROM audiobook_sweep_run ORDER BY id DESC LIMIT 5"
```

…and the same with `library-catalog-2nd --env friend`.

---

## 6. Flipping the mode

**To `enforce` — the gate, and it is a number:**

> 🔴 **≥42 shadow ticks (a week at four-hourly) with ZERO divergences** against
> the script's dry run on the same CSV — ⚠️ **on BOTH halves now**: the
> holdings comparison in §4 *and* the series-volume comparison in §4a. One
> switch flips both, so evidence for one is not evidence for the other.

⚠️ ~~**The clock started 2026-09-06.** The first `audiobook_sweep_run` rows are on
both instances (`04:23` UTC, `trigger: cron`, `state: shadow`), so the tick count
is running — but the rows that carry `seriesVolumes` only begin with the tick
after the 2026-09-05 deploy pair.~~

🔴 **CORRECTED 2026-09-06 ~14:20 UTC (W10-LIB-FLIP) — the clock is barely
running, and a flip attempted that day was REFUSED on this measurement.** Read
on both production databases: **3 run rows each**, of which **one** computed a
plan (`04:23`) and **none has ever carried a `seriesVolumes` object**. The
`08:23` and `12:23` ticks are both `skipped` / `unchanged`.

### ✅ 2026-09-06 — the clock is now REAL, and it is on `/api/health`

Commit `c19fbbf`. **Shadow no longer sends `If-None-Match`, so every four-hourly
tick computes both halves whatever the sibling pipeline is doing** — six
plan-bearing ticks a day instead of ~one, which is what makes *"42 ticks = a
week"* true as arithmetic rather than aspiration. And **you no longer count them
by hand:**

```bash
curl -s "https://library.heygabi.ai/api/health?cb=$RANDOM" | jq .detail.audiobookSweep.gate
curl -s "https://padhard.heygabi.ai/api/health?cb=$RANDOM" | jq .detail.audiobookSweep.gate
```

**Flip when BOTH instances read `cronPlanTicks ≥ 42` AND
`seriesVolumeTicks ≥ 42`** — and when the §4/§4a comparisons have been done by a
person, because `divergences` is `null` and always will be (§2). ⚠️ Count
`cronPlanTicks`, not `planTicks`: the second includes admin `force`d runs, and
forty of those in an afternoon are forty readings of one CSV.

**The clock starts at the first cron tick after the deploy pair.** Deployed
2026-09-06; first counting tick **`16:23` UTC**; tick 42 lands
**`2026-09-13 12:23` UTC** (41 × 4 h). 🔴 **So the earliest honest enforce date is
2026-09-13** — and that is a floor, not a booking: a failed guard, a `502` from
the origin or a redeploy that resets nothing but happens to miss a tick each push
it later, and the §4/§4a comparison still has to be run.

**Three things make today's state not-evidence, and only the first is obvious:**

1. **A `304` short-circuits the whole tick**, series volumes included — the
   return at `audiobook-sweep-run.ts:430-442` is upstream of everything.
2. **The one plan-bearing row predates the series-volume bundle** (no
   `seriesVolumes` key at all, and `seriesCanonEntries: 6` where both hosts now
   report **10**).
3. ~~⚠️ **Only 200-ticks count.** The CSV changes ≈3×/day, so *"42 ticks = a week
   at four-hourly"* is really **~14 days**~~ ✅ **FIXED — shadow fetches
   unconditionally, so all six daily ticks count and a week is a week again.**
   ~~and ⚠️ **`POST … {"dryRun":true}` cannot substitute**: it runs the same
   function and 304s too, returning `plan: null`~~ ✅ **FIXED — `{"dryRun":true,
   "force":true}`** (§3). ⚠️ **What is still TRUE in this point:** *"the route
   half of the parity comparison has never been measured in production"* — the
   2026-09-05 §4 and §4a figures are the SCRIPT's, with the route side produced
   by a local harness. The first `force`d dry run against production is what
   closes that, and nobody has run one: **it needs an owner bearer token, which
   an agent may not have.**

~~**Ways to get a forced 200-tick, cheapest first:** wait for the CSV to change ·
blank the stored etag in `audiobook_snapshot` … · **add a `force` flag to the
admin route that skips `If-None-Match`**, which is the honest fix.~~ ✅ **The
third option was BUILT on 2026-09-06 (`c19fbbf`) and the other two are no longer
needed.** Blanking the etag in particular should not be done — it is a production
write to a state table, and there is now a flag that gets the same result without
one.

Full record and the numbers: [`../TODO.md`](../TODO.md), *"THE FLIP TO
`enforce` WAS REFUSED 2026-09-06"*.

🔴 **The procedure is §4.14 of the info doc** (both lines, the pinned test,
`deploy:both`, a dry run to look at, the first real tick). In short:

Then, and only then: change **both** `AUDIOBOOK_SWEEP_MODE` lines in
`apps/worker/wrangler.toml` to `"enforce"`, in **one commit of its own**, and
deploy the pair. ⚠️ Never as a side effect of an unrelated deploy — that is the
estate's off → shadow → enforce rule, and this switch is the one it was written
for.

```bash
npm run db:migrate:both     # nothing new to apply, but the order is the rule
npm run deploy:both
curl -s https://library.heygabi.ai/api/health   # confirm mode: "enforce"
curl -s https://padhard.heygabi.ai/api/health
```

**🔴 ROLLBACK IS ONE WORD: set the mode to `off`.** Both blocks, one commit,
`npm run deploy:both`. It takes effect on the next tick, needs no migration, and
un-does nothing that was already written — the sweep is idempotent and STEP 11
keeps running regardless, so an `off` instance simply goes back to exactly the
behaviour it had before 2026-09-06.

⚠️ **Rolling the WORKER back is the heavier option and is rarely the right one.**
Migration 0470 is additive (two new tables, nothing altered), so an older bundle
runs fine against the migrated database — but a version rollback also takes back
every unrelated change in the same deploy. Prefer the mode flip.
Version ids live in [`rollback-points.md`](rollback-points.md) and `docs/deploys.log`.

---

## 7. What it costs

| | |
|---|---|
| Money | **nothing.** No model is called. The only external request is one GET |
| Subrequests, cron tick | ~11 of the 50 an invocation gets: 1 fetch, 5 D1 reads (the gate counter is `/api/health`'s, not the tick's), 1 batch, 3 run-row writes |
| Bandwidth, **`off`** | nothing. `enforce` costs what `shadow` does since 2026-12-01: about 1.6 MB every tick |
| 🔴 Bandwidth, **`shadow`** | **1.4 MB EVERY tick.** Six ticks a day × two instances ≈ **17 MB/day**, against a CSV that genuinely changes ≈3×/day. That is the price of the change made 2026-09-06 and it was paid deliberately: while shadow could be `304`'d it produced ~1 usable tick a day out of 6, so the gate's *"a week"* was really ~14 days of waiting on somebody else's publish schedule. Shadow writes nothing to any catalogue table either way — the only thing the extra bytes buy is the **record**, which is the entire purpose of the mode. It ends when the mode flips |
| On an add | one GET of about 1.6 MB, on `ctx.waitUntil`, after the response has gone out. Unconditional since 2026-12-01: answered `304` it had no rows to plan with, and all 24 runs on the main instance up to then planned nothing |

⚠️ **The on-add hook DOES fetch**, which the design said it must not. There is no
row cache to read instead — migration 0470 stores the etag and the row count, not
the rows. Books are added a handful of times a day against a cron that fetches six
times a day regardless. A KV row cache is the follow-up; §4.12 of the info doc
carries the reasoning.

---

## 8. Where everything is

| Thing | Where |
|---|---|
| The decisions (shared with the script) | `packages/core/src/audiobook-sweep.ts` |
| The one statement list | `packages/db/src/audiobook-holdings.ts` |
| The script's renderer over that list | `scripts/lib/audiobook-sql.mjs` |
| **The series-volume decisions** (shared with `backfill:series-volumes`) | `packages/core/src/series-volumes.ts` |
| **Its one statement list** | `packages/db/src/series-volumes.ts` |
| The `lit()` substitution BOTH renderers use | `scripts/lib/sweep-sql.mjs` |
| The fetch, guards, run row, mode | `apps/worker/src/lib/audiobook-sweep-run.ts` |
| The admin verbs | `apps/worker/src/routes/audiobook-sweep.ts` |
| The status line | `apps/worker/src/routes/health.ts` |
| The on-add hook's callers | `routes/catalog.ts`, `routes/gabi-delegated.ts`, `routes/ingest.ts` |
| The tables | migration `0470_audiobook_sweep_state.sql`; the holdings are `0390` and `0090` |
| The recovery path | `npm run backfill:audiobooks -- --remote --commit` — 🔴 **the script is never retired**; it is the only path that works when the Worker is down |
| The series-volume recovery path | `npm run backfill:series-volumes -- --remote --commit` (and `--friend`) — same rule, plus it is the **only** caller that has the Open Library rung at all |
