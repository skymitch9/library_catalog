# Series pages — formats, alternate printings, audiobooks — Information Reference

> **Audience:** Claude sessions. **Status:** TRACKED.
> Last verified: **2026-09-07** for the **NEW §4.9.4 and the §4.9.2 reader
> table** only (W15-LIB-REJ). What WAS measured that day: the shipped SQL, run
> against real SQLite in `apps/worker/src/routes/bookid-index-rejected.test.ts`
> and `packages/db/test/tbr-media-fold.test.ts` (17 new cases; suite
> **2986 → 3003 pass, 0 fail**; `typecheck` and `build` clean).
> ⚠️ **The row counts §4.9.4 quotes were NOT re-measured today** — they are
> W13-LIB's 2026-09-06 reading of both production D1s, carried forward and
> labelled with that date.
> ⚠️ **NOT verified: any rendered page.** Nobody has opened the Audio tab, and
> no verdict has ever been written against a real D1, so the filter has never
> been observed filtering anything. ⚠️ Nothing else here was re-checked.
> Last verified before that: **2026-09-05** for the **NEW §4.13** only — every number in it
> was measured that day: the parity table by running
> `npm run backfill:series-volumes -- --remote` (and `--friend`) dry on BOTH
> production instances before and after the conversion, and the planner over the
> ROUTE's inputs (the published CSV fetched over HTTP + the Worker's own works
> query) beside it; the live counts and the cron evidence by `curl`ing
> `/api/health` on both hosts after the deploy pair (MAIN `6ed4a22b`, friend
> `c57c5173`). 🔴 **One claim in §4.12 is CORRECTED there rather than edited
> away: the cron HAS fired** — both instances carry an `audiobook_sweep_run`
> row from `04:23` UTC, `trigger: cron`, `state: shadow`. ⚠️ **NOT verified in
> §4.13: the `seriesVolumes` sub-object populated on a LIVE run.** The only rows
> that exist predate the deploy, so the key reads `lastRun: null` today; the
> admin route answers **401** unauthenticated (measured) and needs an owner
> bearer this session did not have. ⚠️ Nothing else here was re-checked.
> Last verified before that: **2026-09-05** for the **NEW §4.11** only — the byte-identical
> dry-run diffs it quotes were run that evening against BOTH production
> instances (`--remote` and `--remote --friend`, dry only, never `--commit`),
> and the test counts were read off `npm run test`. ⚠️ **NOT verified in §4.11:
> anything rendered, anything deployed, and any Worker behaviour** — phase 0
> ships no route, no cron and no migration, and nothing under `apps/worker` was
> touched.
> Last verified before that: **2026-09-05** for the **NEW §4.10** only — every number in it
> was measured that evening against production `library-catalog` and the live
> `catalog.csv`: the containment ratios were computed by RUNNING
> `cleanAudiobookTitle` on the real CSV row, and the 121 → 122 / `fold` →
> `work_match` change is the diff between two real `--remote` dry runs taken
> before and after the alias landed. The sweep was then committed on both
> instances. ⚠️ **NOT verified: anything rendered** — `/work/526` and
> `/series/Battle Mage Farmer` need a signed-in eye and have not been looked at.
> ⚠️ Nothing else here was re-checked on 2026-09-05.
> Last verified before that: **2026-09-03** for the **NEW §4.9** only — migration 0450 was
> written and applied `--remote` to BOTH D1s that day (`library-catalog` and
> `library-catalog-2nd`, both ✅), and the counts it quotes were measured against
> both live databases that afternoon. ⚠️ **NOT verified that day: anything
> rendered.** The code is committed and **NOT deployed**, so no live page has
> been seen with the `?` off the chips or with the Audio tab on it.
> ⚠️ Nothing else here was re-checked on 2026-09-03. §4.4's `AUDIO?` sentence
> was corrected in place because it became false; that correction and §4.9 are
> the only edits.
> Last verified before that: **2026-08-26** for **§4.7 and §4.8** — measured against the
> LIVE `catalog.csv` and BOTH production D1s that day (the backfill was run
> `--remote` on each, dry then `--commit`; the cross-instance table is a
> simulation over both catalogs' real works and aliases, not a live donor call).
> ⚠️ **What was NOT verified on 2026-08-26:** the rendered work pages (the
> `/api/works/:id` read needs a session), and the donor route change is
> committed but **its deploy state is recorded in `docs/TODO.md`, not here**.
> Nothing else in this file was re-checked that day.
> Previously **2026-08-23** for §4.4 and §4.6 (migration 0390, the view, and
> the recording count), against a LOCAL D1 — §4.6 with the second *Elantris*
> edition inserted BY HAND, because `KI-6` stops the sweep writing it.
> §3 (the duplicate rule) was last verified **2026-08-11** against a local D1
> fixture through a running Worker. §2, the rest of §4 and below were last
> verified **2026-08-10** against production D1 (read-only) and a browser, and
> their counts have moved since — the catalog held 224 works on 2026-08-11.
> ⚠️ Nothing here was re-checked against PRODUCTION on 2026-08-23; migration
> 0390 has not been applied remotely.

What the series screens now answer, what was measured to get there, and the four
decisions that will look arbitrary if you only read the code.

---

## 1. What changed, in one table

| | |
|---|---|
| **Series list** | Search, four sort orders, gaps-only, all three in the URL. A holdings line per row. |
| **Series page** | Each held rung says what form we hold it in. A summary line above the ladder. |
| **Owned more than once** | A second section: one volume, **two or more copies on the shelf**. ⚠️ Renamed and re-pointed 2026-08-11 — see §3, and do not restore the edition-based rule. |
| **Audiobooks** | `audiobook_holding` (migration 0010, a VIEW since 0390 — see §4.4) + `npm run backfill:audiobooks`. **40 of 157 works, 25%.** |

---

## 2. ⚠️ The measurement that shaped the UI

Production D1, 2026-08-10:

| | |
|---|---|
| works | **157** (was 120 when this work was scoped — the catalog is moving) |
| editions | **156** — `ebook_epub` 117, `paperback` 38, `hardcover` 1 |
| works with 2+ editions | **2** — *White Sand* and *Dinosaur Dance!* |
| series | **27**, over 111 works |
| **physical editions on a work that has a series** | **0** |

That last line is the one that matters. Every physical edition in the catalog
belongs to a children's board book with no series, so **every series page today
is uniformly ebook**. A chip reading EBOOK on all 23 rungs of *Blade Dance* is a
label on the majority, which the sibling Board Game Catalog states outright is a
label nobody reads (`components/ui.tsx`, on `DigitalTag`).

So `SeriesDetailPage` computes `signatureShared`: when every held rung gives the
same answer it is said **once**, above the ladder, and the rungs stay clean. The
moment one volume differs the chips appear on every rung. The page says more as
the shelf gets more interesting, not less — which is the right way round for a
BackerKit import that is about to add a lot of hardbacks.

**Do not "fix" this into an unconditional chip.** It will look like a bug the
first time you read the code against today's data, and it is not.

---

## 3. "Owned more than once" counts COPIES — rewritten 2026-08-11

> ⚠️ **This section replaces the old rule and its heading. Both were wrong.**
> The section used to be called *"Bought more than once"* and fired on
> **editions**; it now says *"Owned more than once"* and fires on **copies**.
> `ownedMoreThanOnce` in `packages/core/src/holdings.ts` is the rule, and it has
> tests. `boughtTwice()` in `packages/db/src/series.ts` is gone.

### 3.1 Three questions, one badge

| The question | The table that answers it |
|---|---|
| Do I own the same **object** twice? | `copy` — and this is what the badge means |
| Do I own the same **book** in two printings? | `edition`, one `work` |
| Do I own the same **text** twice, via a bundle? | two `work`s and `work_relation.contains` |

The old rule answered the middle question under a heading that asked the first.

### 3.2 What was measured, 2026-08-11

Nine works have 2+ editions, in three shapes:

| Shape | Works | Verdict |
|---|---|---|
| **Two media** — ebook + hardcover | 5 (Tress, Yumi, The Sunlit Man, The Frugal Wizard's Handbook, Fires of December) | Ordinary. Never a duplicate. The old rule already excluded these, which is why it was the *second* attempt. |
| **Two printings, one medium** | 3 (*Dinosaur Dance!*, *The Pout-Pout Fish*, *How the Grinch Stole Christmas*) | ⚠️ **All three fired, and all three were wrong** |
| **Superseded file** | 1 (*White Sand*) | Two `ebook_epub` rows, **0 copies** |

⚠️ **The middle group is not real.** All three have 0 or 1 copies:

- *Dinosaur Dance!* — one edition with an ISBN and **no copy**, one with no ISBN
  and **one copy**. One board book, recorded twice by two different scan paths.
- *Pout-Pout Fish* and *Grinch* — two genuine ISBNs each, **zero copies**.

**So the badge was firing on scan artifacts, not purchases, and nothing in the
catalog is genuinely owned twice today.** The section renders for **no series**
until a second copy exists, which is the honest answer.

### 3.3 The rule now

Two or more copies whose `status` is in `HELD_STATUSES` (`owned`, `lent`). Not
editions, not formats, not media.

- **`lent` counts.** The book is ours, it is just in someone else's hands.
- **A wish does not.** "We have the EPUB and want the hardcover" is the ordinary
  wishlist case and shows as a `wanted` copy against a book that is also owned.
- **`sold` and `borrowed` do not.** One has left and the other never arrived.

The panel lists the **copies**, not the printings — a copy that names its
printing borrows that printing's format and name, one that does not says where it
is instead. `copy.edition_id` is nullable by design (migration 0001: *"a copy can
exist before its exact printing is known"*), so the un-named case is ordinary.

⚠️ The copies query in `loadAll` binds `HELD_STATUSES` **first**, so the series
name is `?3` and not `?1`. Reusing the shared `joinScope` there would filter the
catalog to a series called "owned" and silently return nothing.

---

## 4. Audiobooks: why a table, and what it cost

### 4.1 The Worker cannot read the CSV

`audiobook_catalog/site/catalog.csv` is 1,075 curated rows on disk beside this
repo. Every script in `scripts/` reads it directly. **A Cloudflare Worker
cannot** — no filesystem, no sibling repo, and the CSV is not a shipped asset.
[`decisions.md`](decisions.md) §2 records that an `alsoInAudio` flag was dropped
from the scan screen for exactly this: it would have answered `false` for every
book in the house.

`audiobook_holding` is that flag, arrived at from the other side. A script does
the reading, the project's ONE matcher decides, the verdict lands in a table the
Worker can read. **It is a cache of another catalog's rows, never a source of
truth**; deleting every row loses nothing that one script run cannot rebuild.

⚠️ It is deliberately **not** an `edition`. [`decisions.md`](decisions.md) §1
(the retired handoff's open question 5) and `PLATFORM.md` §2.2 both say nothing
merges. Consequences that are the point, not
side effects: `copy` cannot reference one, so nothing can lend or price an
audiobook; and the collection's format filter cannot reach it, so "any format"
keeps meaning "any format of a book in *this* catalog".

### 4.2 The measured match rate — 40 of 157, 25%

Dry run against production, read-only, 2026-08-10:

| | |
|---|---|
| matched | **40 (25%)** — 27 exact title, 13 containment |
| of those, reached only through one of our aliases | **5** |
| no audiobook found | **117 (75%)** |

**25% is low and the reasons are known, not mysterious.** The misses fall into
four groups, and only the last is addressable here:

| Group | Roughly | Why |
|---|---|---|
| Children's board books | ~35 | *Goodnight Moon*, *Fox in Socks*. No audiobook exists, and none is wanted. Not a miss. |
| *Seirei Tsukai no Blade Dance* | 23 | Fan-translated light novels. No English audio exists. |
| *High School DxD* | 15 | Same. |
| **Cradle** | 12 | ⚠️ Audiobooks of these **are** owned in real life. The sibling catalog files them under titles this fold does not reach — the same series `backfill:series-volumes` records as `not_found`. |

So the honest summary is: **the ceiling is nowhere near 100%, and the one group
worth chasing is Cradle.** Twelve works, one series, and the fix is aliases — the
mechanism that already exists and already works (see below), not a looser
matcher.

### 4.3 ⚠️ Our aliases are asked, and they are where the yield came from

The index is built over the *audiobook* rows, which carry no aliases. Ours live
in `work_alias`. So the printed name alone matched **35**; asking under the ten
recorded aliases as well reached **40**.

The five it added are exactly the *He Who Fights with Monsters* volumes, which
Audible files under **Shirtaloon** and this catalog files under Travis Deverell.
`matching.ts`'s author gate rejects them outright under the printed name, and
that rejection is correct — widening it would be the wrong fix. Asking a second
time under a recorded pen name is the right one.

The script tries the printed pair first and it wins ties, so a work with aliases
can only ever *gain* a match. `audiobook_holding.via_alias` records which alias
was spent, because a match that needed an alias disappears silently if that alias
is ever removed.

### 4.4 `matched_via` is stored and shown

13 of the 40 rest on containment — the rung `matching.ts` opens by blaming for
three wrong-game matches in the sibling project. All 13 are the same benign
shape, a `- MM` suffix this catalog adds and the audiobook catalog does not:

```
"Oathbound Healer - MM"   ←→  "Oathbound Healer"        0.80
"Under Ashen Skies- MM"   ←→  "Under Ashen Skies"       0.86
"Tamer: King of Dinosaurs Book 7" ←→ "Tamer: King of Dinosaurs"  0.89
```

⚠️ The five *Tamer* rows all match the **same** audiobook row — the series' base
title. That is a real weakness of containment and it is visible rather than
hidden. ⚠️ **AMENDED 2026-09-03: the chip no longer renders `AUDIO?`.** It reads
a flat `AUDIO`, and the partial-title fact lives in the tooltip, in the work
page's provenance sentence, and — the part that makes the change honest — in a
verdict the owner can record. See **§4.9**. Read the dry run's containment list
before every `--commit`; nothing about that changed.

---

### 4.5 ⚠️ `audiobook_holding` is a VIEW now — migration 0390, 2026-08-23

The table's rows moved to **`audiobook_edition_holding`**, keyed
`(work_id, audio_key)` instead of `work_id` alone, and `audiobook_holding` was
recreated as a **view** over it with the same name, the same columns and the
same column order. Every existing reader — `packages/db/src/series.ts`,
`works.ts`, `apps/worker/src/routes/audiobook-mapping.ts`, `reviews.ts`,
`warnings.ts` — was untouched, and there is exactly one writer
(`scripts/backfill-audiobook-holdings.mjs`), which is what made the swap safe.

**Why.** `work_id` as a lone primary key means one work holds one audio row, and
the household owns two *Elantris* recordings — `catalog.csv:995`, full cast, no
series; `catalog.csv:996`, the Tenth Anniversary edition, series *Elantris*,
volume 1, read by Jack Garrett. Last write won, and the edition that KNEW the
series is the one that lost. Work 514 showed an audiobook with no series while
the fact that would fill the column sat in a row that could not be stored.

**The view picks a WHOLE row**, ranked `(series IS NULL)`, then
`(index_display IS NULL)`, then `audio_key` — never merged fields. Stitching one
edition's title onto another's series would describe no audiobook anybody owns,
and `title` exists precisely so a wrong match is noticeable by eye.

**`audio_key` is `raw_title`** — the sibling catalog's verbatim string, the same
one migration 0340 added as the content-warning key. The edition identity here
and the warning identity there are therefore one string and cannot drift.

**What to write, and what to read.** Write `audiobook_edition_holding`; a view
cannot be written. Read the view for the per-work question every existing caller
asks, and `listAudioEditions` in `@lc/db` for the set. New columns `audio_key`
and `narrator` are deliberately absent from the view.

⚠️ **Measured, and the reason work 514 is not fixed by this alone:** the schema
now stores two editions, but the MATCHER still finds only one. Folded, our side
is `elantris` (8 chars) against `elantris tenth anniversary special edition`
(42) — a ratio of 0.19 against the 0.6 containment floor, the same floor that
stops *Mistborn* reaching *Mistborn: The Final Empire*. `matchIndexedWorkAll`
removes the early return and changes no gate, so row 996 is still refused.
Closing it needs a decision nobody has made — see `docs/KNOWN_ISSUES.md`.

Across the whole 1,081-row sibling catalog, exactly one pair is a genuine second
edition that the unchanged gates admit: *The Fellowship of the Ring*, dramatized
against standard.

### 4.6 The count is SAID, not implied — 2026-08-23

Owner: *“have it say 2 on the physical and ebook libraries; on audiobook have
them be different since they're different files being served.”* So the work page
says *“You own 2 audiobooks of this book”* and the ladder chip reads **AUDIO 2**,
both from `audioEditionCountSql` in `packages/db/src/works.ts` — the one
definition, reused, never a second COUNT at a second call site.

⚠️ **It counts RECORDINGS; the ladder's *“N of M on audio”* counts RUNGS**, and a
volume owned twice is still one rung — the view above guarantees it, and
`packages/db/test/audio-edition-count.test.ts` pins it.

⚠️ **It is not `listAudioEditions(…).length`.** That list carries stale rows on
purpose; the count filters `stale_at IS NULL`, so one live and one withdrawn
edition is legitimately two rows and the number one.

⚠️ **And the count had to reach `signatureOf`, not just the chip** — chips are
suppressed when every held rung agrees, and *Elantris* is one held volume, so a
chip-only change would have rendered nothing at all. Same shape as the
`matched_via` trap in §5.1's neighbourhood; see `components/RungMedia.tsx`.

The ebook library (`ebooks.heygabi.ai`) is `audiobook_catalog`'s
`site/ebooks.html` and was deliberately left alone — `docs/TODO.md` names the
two files and why its join cannot count yet.

### 4.7 🔴 "The alias exists and it STILL didn't link" — an EDITION SET, 2026-08-26

**The symptom to search for.** A work has a `work_alias` row spelling the
audiobook's title *exactly*, the backfill reports the alias rows as read, and the
work is still filed under **"no audiobook"**. Or the quieter half: a link that
used to exist is silently `stale_at`, and nothing says why.

**What it is.** ⚠️ **Two rows in `catalog.csv` that fold to the same title.**
The matcher treats every multi-member fold as rows it cannot tell apart and
refuses — correctly for different volumes (§4.5, and `KI-9`), and **wrongly for
two recordings of one book.** The alias never failed; it reached the right
string and the fold refused it.

**Measured 2026-08-26** — `catalog.csv` rows 98 and 99, *Isles of the
Emberdark*, both `Secret Projects` #5, both Brandon Sanderson:

| | narrator | year | cover |
|---|---|---|---|
| row 98 | Kaleo Griffith, Jennifer Jill Araya | 2025-07-10 | `Isles of the Emberdark - A Cosmere Novel Secret Projects, Book 5.jpg` |
| row 99 | **Brandon Sanderson** | 2025 | `Isles_of_the_Emberdark_by_Brandon_Sanderson.png` |

`disambiguateByVolume` saw a two-member fold and asked which one carries our
volume number. **Both carry 5**, so `withVolume.length === 2` and it refused.
Consequences on both instances: padhard **#348** filed under "no audiobook"
(0 `audiobook_edition_holding` rows), and main **#4**'s row marked
`stale_at 2026-08-17` — *the day the second recording landed in the CSV*, with
no signal anywhere that a link had gone away.

**The rule now — `isEditionSet` in `packages/core/src/matching.ts`.** A fold
whose members all state the **same non-null series AND the same non-null volume
number** cannot be different volumes; they are recordings of one book, which is
exactly what migration 0390's per-edition key exists to hold. Such a group is
returned whole by `matchIndexedWorkAll` and as its first member by
`matchIndexedWork`, so `lookupAll(...)[0] === lookup(...)` still holds.

⚠️ **Nothing else loosened.** The author gate, `numbersAgree`, the 0.6
containment floor and every different-VOLUME refusal are untouched — *The
Eminence in Shadow*, *Space Knight* and *Reincarnated as a Sword* still refuse,
and `packages/core/test/core.test.ts` pins each. Requiring the SERIES to agree
as well as the number is what stops two unrelated books sharing a title, an
author and a volume number from being called editions of each other.

**Measured effect, both instances, 2026-08-26 (`--remote` dry run, then
committed):**

| | matched works | audio editions |
|---|---|---|
| main, before → after | 131 → **135** | 132 → **140** |
| padhard, before → after | 115 → **119** | 115 → **123** |

Every one of the eight new editions on each side is `matched_via = 'exact'`.

**⚠️ It also supersedes `DONE.md`'s 2026-08-25 note *"do not try to fix this in
the matcher"*** about the dramatized ACOTAR volumes. Audible splits one
dramatization across `(Part 1 of 2)` / `(Part 2 of 2)`; `cleanTitleWithSeries`
strips the part and series decoration, and the halves fold to one title, one
series, one volume — an edition set. They now link directly instead of only
through an `audiobook_series_link`. The series-link is still the right tool for
a whole series; it is no longer the *only* tool here.

⚠️ **The consequence to know:** a two-part dramatization now counts as **two
recordings** in §4.6's *"You own N audiobooks"*, because that is what the rows
say. They are two files of one performance, not two performances. Nothing in the
data distinguishes them from a genuine second edition, and inventing a
`Part N of M` rule would put a second title-parsing heuristic beside
`cleanAudiobookTitle` — the drift `matching.ts` opens by banning.

#### ⚠️ The half this does NOT close: two recordings with the SAME raw title

`audiobook_edition_holding` is keyed `(work_id, audio_key)` and **`audio_key` is
`raw_title` verbatim** (§4.5). The two *Isles of the Emberdark* rows have the
**identical** `raw_title`, so they collide on that key: the matcher hands back
both, the backfill's per-edition map collapses them, and **one row is stored,
not two.** Works #4 and #348 each show *one* audiobook — right for the owner's
question, and short of the truth.

Storing both would need `audio_key` to carry something more (the narrator, or the
cover file) — and ⚠️ **`audio_key` is a persisted key deliberately equal to the
content-warning key**, so changing it is a **migration with its own review**, not
an edit. Written up for the owner in `docs/TODO.md`. The ACOTAR parts are
unaffected: their raw titles differ, so both halves store.

### 4.8 Cross-instance "same book" — the donor asks BOTH sides' aliases, 2026-08-26

The other half of the same owner report. `work_key` is
`normaliseTitle(title)|normaliseTitle(primaryAuthor)`, so **the printed title is
baked into it** — and the two instances hold different print editions:

| | padhard #348 | main #4 |
|---|---|---|
| title | `Isles of the Emberdark: A Cosmere Novel` | `Isles of the Emberdark` |
| `work_key` | `isles of the emberdark a cosmere novel\|brandon sanderson` | `isles of the emberdark\|brandon sanderson` |
| edition | `9781250415394` hardcover (Tor) | `9781938570506` hardcover (Dragonsteel) + epub |

Neither `work_key` nor the folded title reaches the other, and ⚠️ **`work_key`
is a persisted key — re-deriving it is a migration, not an edit**
(`packages/db/src/works.ts`). Identity is therefore bridged with **aliases**,
which is what `work_alias` has been for since migration 0005:

- **Responder** (`apps/worker/src/routes/donor.ts`): on a fold miss it builds a
  `WorkIndex` over its works **and its title aliases** and asks
  `matchIndexedWork` — the one matcher, author gate and ambiguity refusals
  intact.
- **Asker** (`apps/worker/src/lib/details-sweep.ts`): sends its own recorded
  title aliases as repeated `alias=` parameters in the **same** request. ⚠️ One
  fetch whatever the count, so the donor step still costs exactly **one**
  subrequest and `estimateSubrequests` / `FREE_LADDER_SUBREQUESTS` are unchanged.

**Measured over both live instances, 2026-08-26** (works that match today: 38
each way):

| Rung | padhard → main | main → padhard |
|---|---|---|
| responder's own aliases | **+3** | **+4** ¹ |
| asker's aliases sent on the wire | **+3** | **+3** |
| subtitle-stripped (**not built**) | +2 | 0 |

¹ ⚠️ One of those four was a **containment** match and is now **refused**: main
#222 *"Dungeon Crawler Carl: Crocodile"* reaching padhard #25 *"Dungeon Crawler
Carl"* at 0.86 — two different books. The rung takes `exact` and `alias` only,
because the donor's findings are applied with **no person in the loop**.
Containment stays right for the audiobook backfill, whose output a person reads
before committing.

⚠️ **The subtitle-stripped rung was measured and deliberately NOT built.** Of
its two hits, *"Keepers of the Light: Book Two of the Broken Prophecies"*
(padhard #489) reaching *"Keepers of the Light"* (main #328) **cannot be settled
without the owner** — the subtitle says book two while BOTH rows record
`series_index_sort = 1`. That is the *"Tamer: King of Dinosaurs"* shape
`splitSeriesPrefix`'s own header warns about, arriving in real data. Both
candidates are in `docs/TODO.md` for confirmation; the durable fix for a pair he
confirms is **one `work_alias` row**, which this rung then matches for free — the
same mechanism the 2026-08-25 near-miss audit used, at one INSERT and no code.

---

### 4.9 The `?` came off the chips, and the answer went in the edit box — 2026-09-03

**Owner, ~14:37 Phoenix, verbatim:**

> "Also I see a lot of books asking if this is the right audio, can we make all
>  of those question ones show the audio even if not sure and then we can confirm
>  if it's right in the edit menu later? Any dramatic misses ping me about"

Approved as the two-part change below at **15:03** — *"Yes do it"*.

#### What "a lot" actually was — measured 14:40, both live D1s

| | MAIN | padhard |
|---|---|---|
| work-level `containment`, live | **8** (all 0.80–0.82: seven *Harry Potter … (Full-Cast Edition)*, plus *Space Knight Book 1* → "Space Knight") | 0 |
| work-level `containment`, stale | 1 — ⚠️ work **#72** *Tamer Book 11* → "Tamer: King of Dinosaurs", the §4.4 shape, and the ONE genuine miss. Already stale, so already shown lighter | 0 |
| series-level `fold`, live | 6 | **27** (DCC ×8, He Who Fights with Monsters ×12, + 7 singles) |
| series links already confirmed (0110) | 8 | 1 |

⚠️ **So "a lot" was padhard's SERIES pages, not the work-level matches** — and
the two halves have different mechanisms. Nothing in this section changes the
series-level one; §4.9.3 says why.

#### 4.9.1 Display — the hedge moved, it did not vanish

`audioToken` returns `'audio'` for a containment match, so a hedged rung signs
exactly as a certain one does; `Media` and `GapMedia` render no `?`;
`mediumPhrase` says *"on audio"* for both tokens; and `matchProvenance`'s
containment sentence became **"Matched on a partial title (81% title match) —
confirm it in ✎ Edit this book."**

⚠️ **Migration 0010's rule is intact.** Provenance is still SHOWN — reworded
into a pointer, never removed. The doubt now lives in three places that can act
on it (the chip tooltip, that sentence, the Audio tab) instead of one that
could not (a `?` nobody could answer).

⚠️ The retired `'audio?'` branches in `mediumPhrase` are **kept, not deleted**:
it is exported and takes a plain string, so an old token must produce the
current words rather than falling through to a literal "audio?" mid-sentence.

#### 4.9.2 Confirm — migration 0450, `audiobook_match_review`

`(work_id, audio_key, verdict, decided_at, decided_by)`, PK `(work_id,
audio_key)`, verdict `'confirmed' | 'rejected'`.

⚠️ **A table and not a fourth `matched_via` value**, for migration 0110's reason
one grain finer: `backfill-audiobook-holdings.mjs` upserts `matched_via =
excluded.matched_via` three times a day, so a verdict kept there survives
exactly until the next run. **A script-owned column cannot hold a human
decision.**

`audio_key` is the sibling catalog's **verbatim** title —
`audiobook_edition_holding.audio_key` = 0340's `raw_title`, falling back to
`title` where that is NULL, exactly as 0390's own copy statement derives it.
⚠️ A verdict recorded against the fallback key stops matching once a backfill
run fills in the real `raw_title`; the row survives and the recording simply
reads un-reviewed again. That is deliberate — the alternative, keying on
`work_id` alone, cannot tell the two *Elantris* recordings apart, which is the
whole reason 0390 exists.

Rows are never deleted (0003); re-deciding is an UPSERT.

**Write path:** `POST /api/works/:id/audio-review`, `editCatalog` — the same
gate every other edit-box write carries, and the same one the series-level twin
`POST /api/series/:name/audio-link` uses. Guarded against a key no cache row
carries, and that refusal is a worded 404.

**What a `rejected` verdict hides, and where the decision was made:**

| Reader | Filtered? | Why |
|---|---|---|
| shelf Audio rows (`shelf-view.ts`) | **yes** | done in the WEB, not server-side: one payload feeds both the shelf and the edit box, and the tab needs the rejected row |
| series ladder audio chip (`packages/db/src/series.ts`) | **yes** | the chip is now a flat claim — leaving it would assert what the owner said is false |
| `audioEditionCountSql` | **yes** | it is a claim of OWNERSHIP; a judged-wrong match is not a book we hold |
| `BINDING_CLAUSE.audiobook` (collection filter) | **yes** | "show me what I have on audio" |
| `free-details.ts` rung 1 | **yes** | it must not believe a rejected recording's series/volume — and it says so out loud in `skipped[]` |
| `routes/audiobook-mapping.ts` (machine export) | **yes** | its own header: *"better to answer nothing than to propagate a fact this catalog has already flagged as doubtful"* — applies harder to a match a person judged wrong than to a stale one |
| `getAudiobookHolding` / `listAudioEditions` | **no** | they CARRY the verdict. The edit box is where it is taken back, so it must see the row |
| `workDeletionReport`'s cache count | **no** | that dialog is about what CASCADE removes, and a rejected row is still removed |
| `reviews.ts` `/bookid-index` | **yes — 2026-09-07** | see §4.9.4 |
| `packages/db/src/tbr.ts` `BRIDGE_SELECT` (all three audio rungs) | **yes — 2026-09-07** | see §4.9.4 |
| `packages/db/src/tbr.ts` `formatsForWorks`'s audio query (the TBR page's audio CHIP) | **yes — 2026-09-07** | ⚠️ **this reader was not on the original survey at all.** It is an ownership claim, the same class as `audioEditionCountSql`; leaving it would have made one page contradict itself the moment anybody pressed the button — the entry stops bridging while the chip still offers the rejected recording's link |
| `ebook_holding`, the TBR bridge's 4th rung | **n/a** | 0450 is about RECORDINGS. There is no ebook verdict table and this table cannot key one |

A `confirmed` verdict changes **words only**: the provenance sentence becomes
*"Confirmed by you as the right recording."* and the tooltip drops its hedge. It
cannot add a holding, raise a count or close a gap — like 0110, it only ever
annotates something already there.

#### 4.9.3 ⚠️ Two grains, two controls — and why the series half was left alone

| | grain | confirmed where |
|---|---|---|
| `audiobook_series_link` (0110) | one SERIES | `/series/<name>` — "Same series — I own these" |
| `audiobook_match_review` (0450) | one RECORDING of one WORK | the book's edit box → **Audio** tab |

A `fold` rung has **no `work_id`** — it is a volume this catalog does not hold —
so nothing in 0450 can reach it, and nothing in 0450 can move `maybeOnAudio`.
The Audio tab therefore **links** to the series page rather than growing a
second control.

⚠️ **`completeness.ts`'s *"N possibly on audio"* and `gapAudioLabel`'s fold
caption were deliberately NOT reworded**, even though the chip above them lost
its `?`. Those rungs are still counted as **MISSING** by the arithmetic, and
that file's own header warns that a rung the arithmetic has stopped calling
missing beside a caption that still hedges is one screen contradicting itself —
the inverse holds just as hard. Unhedging the words there is a change to the
COUNT, not to the wording, and it was not asked for.

#### 4.9.4 The last two readers were filtered — 2026-09-07, and the edit box grew a line the same day

**Owner, 2026-09-07 02:10 Phoenix: *"take your recs"*** — the recommendation
being *"ship the `rejected` audio-verdict filter, plus the edit-box line"*.

The two `no — open` rows above were open for four days for one stated reason:
filtering them *"would silently move existing reviews / TBR entries and nobody
has measured what that touches"*. **That was measured on 2026-09-06 (W13-LIB)
before anything was written**, and it is the whole basis of the decision:

| | `library-catalog` (main) | `library-catalog-2nd` (padhard) |
|---|---|---|
| `audiobook_match_review` rows, any verdict | **0** | **0** |
| live `audiobook_edition_holding` rows `matched_via = 'containment'` | **9** (8 live, 1 stale) | **0** |
| …of those, works carrying a review-derived read state | **8 of 8 live** | **0** |

⚠️ **So the filter is a NO-OP on the day it ships, on both instances**, and it
was shipped anyway: nothing can move until somebody presses *"Not this one"*,
and the risk it was held back for is currently empty. What it buys is that the
FIRST rejection retracts the bridge that recording was speaking through,
instead of leaving a match the owner has judged wrong still reaching into
another catalog's documents.

**What it GOVERNS** is the number that matters: works **249** (*Space Knight
Book 1*) and **334 / 347 / 445 / 446 / 447 / 448 / 449** (the seven *Harry
Potter … (Full-Cast Edition)* recordings). Every one carries `read_state =
'read'`, `read_state_how = 'rating'` and a cached rating of 3.5–5, all stamped
`2026-09-05 23:30:37` — written by the observed-ratings sweep off a review
document. ⚠️ **Those eight can only have arrived through `/bookid-index`, and
that is measured rather than assumed:** `workKeyForAudiobookRow` over the
recording's own title gives `harry potter and the goblet of fire full cast
edition|j k rowling`, while work 334's `work_key` is `harry potter and the
goblet of fire|j k rowling`. **Different strings** — no review document could
reach the work by key, so the index is the only path.

##### ⚠️ The cost, and the line that had to ship beside the filter

The same eight rows, seen from the other side, are what a mis-press costs: a
stray rejection on a Harry Potter rung stops a genuine 4.5-star read state
being re-derived. So the edit box's Audio tab now prints **`REJECTION_COST`**
(`apps/web/src/lib/shelf-view.ts`, beside `matchProvenance`) **above the two
buttons**, naming the review and to-be-read bridges among what a rejection
hides.

🔴 **It promises no retraction, because the filter performs none.**
`applyObservedRatings` only ever writes — it never clears a read state and
refuses any row a person stamped — so a rating already on the book **stays on
the book** after a rejection. The filter stops it being re-derived; it does not
undo it. Any wording that implied otherwise would describe a feature that does
not exist, and `apps/web/test/audio-match-review.test.ts` fails on it.

⚠️ **The string lives in `lib/shelf-view.ts`, not in the component**, because
`AudioMatchReview.tsx` imports `../api.js`, which loads Firebase at module
scope and cannot be imported by the no-DOM test harness. One string, one home,
and it is the home a test can reach.

##### ⚠️ Qualify the work-id expression, or the filter silently never fires

`notRejectedSql` interpolates its work-id expression into a correlated subquery
whose own `FROM` is `audiobook_match_review amr` — **a table that has its own
`work_id` column**. A bare `work_id` there binds to `amr.work_id`, compares the
row to itself, and holds for every row. Every branch of `BRIDGE_SELECT`
therefore carries a table alias (`ah`, `aeh`, `eh`); that aliasing is
load-bearing, not tidiness, and both new test files pin it with a
"rejection filed against ANOTHER work" case.

Two key expressions, deliberately: the `audiobook_holding` VIEW exposes no
`audio_key`, so its recording key is `COALESCE(raw_title, title)` (0390's own
derivation); the per-edition table carries `audio_key` itself.

⚠️ **NOT verified:** nobody has pressed either button against a real D1 — the
route has still never written a verdict, which is the owner's own remaining
step. Everything above is measured SQL and measured row counts, not an
end-to-end press.

---

### 4.10 🔴 A BARE title can be FURTHER from the audiobook than a decorated one — *Battle Mage Farmer*, 2026-09-05

**Owner, 16:37 Phoenix, verbatim:** *"I added battle mage farmer and it didn't
associate the audiobook right away."*

Two separate things were true, and the obvious fix was only the first of them.

**1. The title carried its own series and volume, against convention.** Work
526 was added as *"Battle Mage Farmer, Book 1: Domestication"* with
`series_index_display` `'Book 1'`. This catalog keeps both of those in COLUMNS:
work 221 is `The Primal Hunter` / series `The Primal Hunter` / display `1`, work
263 is `Dungeon Crawler Carl` / display `1`. Corrected to the bare title (batch
`owner-2026-09-05-battle-mage-farmer`, four fields including a `work_key` move —
`DONE.md` for why that was safe here).

**2. ⚠️ The retitle did NOT make the sweep match, and could not.** Measured
immediately after it landed: the dry run still listed the work under *"no
audiobook found"*. `cleanAudiobookTitle` reduces the CSV's *"Domestication - A
Fantasy LitRPG Adventure (Battle Mage Farmer, Book 1)"* to **"Domestication - A
Fantasy LitRPG Adventure"** — it strips the parenthetical series+volume and
keeps the publisher's subtitle, which is not decoration it knows about. So
containment compares 13 characters against 40:

| ours | theirs | ratio | vs the 0.6 floor |
|---|---|---|---|
| `battle mage farmer book 1 domestication` (39) | `domestication a fantasy litrpg adventure` (40) | — | not contained at all |
| `domestication` (13) | the same (40) | **0.325** | further under it |

🔴 **The lesson worth keeping: shortening a title moves it AWAY from a
containment match, not towards one.** "Fix the title and the sweep will find
it" is intuitive and wrong on this shape — the floor is a *ratio*, so the
shorter side of a substring pair is penalised. Both changes were needed and
neither substitutes for the other.

**The bridge is an asserted alias, not a lowered floor** — `seed-audiobook-
aliases.mjs`, whose header already argues this for the identical *"The Primal
Hunter - A LitRPG Adventure"* row (0.41) from the same publisher's subtitle
habit. One row added, `work_alias` 41 → 42, and the script proves an alias
reaches something before storing it. Result: matched 121 → 122, and the series
mapping went **`fold` → `work_match`** with 9 rungs, so *Battle Mage Farmer*
stopped being one of the two series that "map on the folded name alone".

⚠️ **This is why the answer to "it didn't associate right away" is never a
threshold change.** §4.3 and `matching.ts`'s header record what a second, looser
similarity rule cost the sibling Board Game Catalog: three wrong games shipped.

---

### 4.11 ⚠️ ONE PLANNER, TWO CALLERS — the sweep's decisions left `scripts/` — 2026-09-05

**The sentence to carry away:** `npm run backfill:audiobooks` no longer *makes*
the audiobook association decisions. It **renders** them. The decisions live in
`packages/core/src/audiobook-sweep.ts`, and the Worker route being built in the
later phases calls the same function over the same rows.

This is phase 0 of
[`catalog-platform/docs/info/audiobook-association-route.md`](../../../../catalog-platform/docs/info/audiobook-association-route.md),
which exists because of §4.10's owner report: *"I added battle mage farmer and
it didn't associate the audiobook right away."* The diagnosis there is that the
trigger is on the wrong side — the sweep fires when the AUDIOBOOK catalog
changes, and the owner changed the LIBRARY. Phase 0 builds nothing that fires;
it makes the decision code reachable from a place that can.

#### What moved, and what deliberately did not

| | Now lives in | Was |
|---|---|---|
| CSV parse + row mapping | `packages/core/src/audiobook-csv.ts` — `parseAudiobookCsv` | `scripts/lib/audiobooks.mjs` |
| The series-canon fold RULE | `packages/core/src/series-canon.ts` — `normText`, `buildSeriesCanonMap`, `canonicalSeriesIn` | `scripts/lib/series-canon.mjs` |
| The canon DATA, bundle-ready | `packages/universes/src/series-canon.ts` — `seriesCanonMap`, `seriesCanonEntryCount` | (new) |
| Phases 1 and 2 — every decision | `packages/core/src/audiobook-sweep.ts` — `planAudiobookSweep` | `scripts/backfill-audiobook-holdings.mjs` |
| The `lit()` SQL rendering | `scripts/lib/audiobook-sql.mjs` — `renderSweepStatements` | same script, inline |
| 🔴 **The matcher** | `packages/core/src/matching.ts` — **unchanged, unwrapped** | — |
| The disk read, the two D1 reads, the zero-row refusal, the printed report | **still the script** | — |

🔴 **The plan is DATA, not SQL,** and that is the hinge. The script interpolates
`lit()` strings through `wrangler d1 execute`; a Worker binds prepared
statements. A planner that returned SQL could only ever have had one caller — and
two callers deciding separately which audiobook belongs to which book is exactly
the drift `matching.ts` opens by blaming for three wrong games.

#### The measurement that says it worked

The acceptance test is that the script's dry-run output does not change by one
character. Captured before the first commit, re-run after the last, `--remote`
on **both** instances:

| | lines | works | matched | editions | series | statements | diff |
|---|---|---|---|---|---|---|---|
| main | 561 | 411 | 122 | 127 | 31 | 317 | **EMPTY** |
| padhard | 843 | 677 | — | — | — | 263 | **EMPTY** |

⚠️ **Byte-identical, not "identical apart from timestamps"** — the report block
prints no clock, which is what makes it usable as a diff instrument at all.
Dry runs only; `--commit` was not passed at any point.

#### ⚠️ The one behaviour difference, and which side is stale

`scripts/lib/series-canon.mjs` reads `catalog-platform/data/series-canon.json`
**live out of the sibling checkout**, because a hand-run script has no `prebuild`
step. A Worker cannot read across repos at runtime, so it reads the copy
`scripts/sync-universes.mjs` materialises into `packages/universes/generated/`.

**They can disagree, and when they do the ROUTE is the stale one** — its canon is
as fresh as the last deploy, the script's as fresh as the last `git pull`. That
is accepted, because the canon governs only phase 2's `fold`-vs-`work_match`
hedging and a missing canon already degrades to plain `normaliseTitle` by design.
The guard is `seriesCanonEntryCount`, which the sweep's `/api/health` line will
report: **zero is the number that means something**, because it says the bundle
shipped with no canon at all.

#### 🔴 `scope` — the guard that only matters once there is a route

`planAudiobookSweep` takes `scope: { kind: 'all' } | { kind: 'works', ids }`, and
the stale phases run **only** under `all`. The per-work hook will have looked at
one book, so it has no standing to say any other row is gone — and on a Worker
that mistake would mark every holding on both instances stale while looking
exactly like success. `packages/core/test/audiobook-sweep-scope.test.ts` pins it,
with a control test proving the same fixture *does* stale five rows under `all`,
so the guard test cannot pass vacuously.

⚠️ **A scoped run also refuses to write a `fold` rung**, which the design did not
cover and which is not the same question. A scoped run holds a fraction of the
evidence, so its `fold` verdict is an *absence* of proof rather than a weaker
proof — and `series_matched_via = excluded.series_matched_via` on every upsert
means writing it would **downgrade** a `work_match` rung a full sweep had already
earned. Those series are named in `report.foldSeriesDeferred` and left to the
cron.

#### What phase 0 does NOT do

**No route, no cron, no migration, no deploy.** Nothing under `apps/worker`
changed. ⚠️ The new modules are re-exported from `@lc/core`'s barrel, so they may
ride into the Worker bundle as dead code on the next unrelated deploy; nothing
calls them until phase B. 🔴 **The script is never retired** — it is the only path
that works when the Worker is down, it is the recovery tool
[`access/RECOVERY.md`](../access/RECOVERY.md) assumes, and it runs offline and
before a deploy against a checkout.

**Commits:** `965d226` (CSV) · `e307bc3` (loader) · `bb7af18` (canon) · `e2f4aee`
(planner) · `8f38125` (script + gate).

### 4.12 🔴 THE SWEEP IS A ROUTE NOW — deployed to both instances in SHADOW, 2026-09-06

Design of record:
[`catalog-platform/docs/info/audiobook-association-route.md`](../../../catalog-platform/docs/info/audiobook-association-route.md).
§9 steps 6–14, on top of §4.11's phase 0. **Operating it is
[`access/audiobook-sweep.md`](../access/audiobook-sweep.md)** — this section is
the *why*, that one is the *how*.

> **Last verified: 2026-09-06.** Measured today: migration 0470 applied to both
> instances; both deployed and answering `detail.audiobookSweep.mode = "shadow"`;
> the phase-1 plan equality measured on both (below). ⚠️ **NOT measured: a real
> cron tick, a real on-add hook firing, and the admin route end to end** — all
> three need either a Firebase bearer or the clock, and the session that built it
> had neither.

#### 🔴 The diagnosis, restated because it is the whole design

The sweep was already automated — it is **STEP 11** of the audiobook pipeline and
has run against **both** instances every 8 hours since before 2026-08-25. So the
owner's *"I added battle mage farmer and it didn't associate the audiobook right
away"* was never "nobody runs it". It is:

> **The trigger was on the wrong side of the relationship.** The association
> fires when the AUDIOBOOK catalog changes. He changed the LIBRARY, and nothing
> on the library side had a trigger at all.

*Battle Mage Farmer*'s eleven audiobook rows were in the CSV a day before he
added the print book. The data was there the whole time; **the library had no way
to ask.**

⚠️ **This is also why "run the sweep more often" is not the fix.** A cron alone
still leaves a gap between the add and the next tick. The **on-add hook** answers
*"right away"*; the **cron is the backstop** for what the hook missed and for
whatever the sibling catalog gained since. Build only one of the two and you
rebuild the same complaint at a shorter interval.

#### The three doors, and what each is allowed to do

| Trigger | Fires when | Scope | May mark stale? |
|---|---|---|---|
| `cron` | `23 */4 * * *`, both instances | `{ kind: 'all' }` | ✅ yes — it looked at everything |
| `on-add` | `POST /api/works`, GABI's `add-isbn` | `{ kind: 'works', ids: [id] }` | 🔴 **never** |
| `admin` | `POST /api/admin/audiobooks/sweep` | `{ kind: 'all' }` | ✅ yes |

🔴 **The hook's inability to stale anything is a TYPE, not a convention** —
`planAudiobookSweep` emits zero stale entries under `{ kind: 'works' }`, and emits
a rung only where that run itself corroborated the series. §4.11's `scope` section
carries the reasoning; what phase B adds is the caller that passes it and a test
that the recorded run says `scope: "works"` with zero stales.

⚠️ **The bulk ebook importer passes `'defer'` and does nothing at all.** One hook
per row against a thousand-book import is a thousand index builds and a thousand
fetches of a 1.4 MB CSV — for an audiobook row set that is *identical for every
work in the run*. The cron picks them up.

#### 🔴 The four guards — why a cron is more dangerous than a script

⚠️ **Seven since 2026-12-01**, and the snapshot rule and the conditional GET
below changed with them: §4.14 is current where the two differ.

The stale phase marks every holding it did not reproduce. In a script that is
safe: a missing file exits 1 in front of the person who started it. **A Worker's
failure looks like success** — a Pages deploy mid-flight, a truncated body, an
origin error page served with a `200` — and the sweep would then mark *every
holding in the catalog* stale, on both instances, with nobody watching.

| # | Guard | Verdict recorded |
|---|---|---|
| 1 | zero audiobook rows parsed | `failed: empty snapshot` |
| 2 | more than **3%** fewer rows than the last successful fetch | `failed: drift`, with BOTH numbers |
| 3 | a scoped run stales nothing | (enforced in the planner, as a type) |
| 4 | zero WORKS read from D1 | `failed: empty-read` |

Guard 4 is **not in the design**, and it is here because phase 0 measured it: one
`--remote` run returned *"0 work(s) in the REMOTE database"* and **exited 0** —
wrangler handing back an empty result set with no error. Re-running gave the full
411. In a Worker that same empty read reaches the stale sweep with nothing to
reproduce, which is guard 1's disaster arriving through the other door.

⚠️ **The snapshot is written only AFTER the guards pass.** A snapshot written from
a refused fetch poisons the drift baseline: the next tick would compare against
the broken number, find no drift, and sail through — guard 2 destroying itself on
first use. There is a test for exactly that.

#### The mode ladder, and the numbered gate out of shadow

`AUDIOBOOK_SWEEP_MODE`, in both `[vars]` blocks. **Ships `shadow`.**

| Mode | Does | Gate to the next rung |
|---|---|---|
| `off` | no fetch, no run row, nothing costs | — |
| **`shadow`** ← today | computes the whole plan, records its COUNTS in `audiobook_sweep_run.detail_json`, **writes nothing**. STEP 11 still does the writing | 🔴 **≥42 ticks (a week at four-hourly) with ZERO divergences** against `npm run backfill:audiobooks -- --remote` on the same CSV |
| `enforce` | the cron writes; the on-add hook goes live. **STEP 11 keeps running unchanged** | STEP 11 finds nothing to do on consecutive runs — itself the proof, and free because the sweep is idempotent |

⚠️ **This var FAILS CLOSED**, the opposite posture to `BILLING_POLICY` a few lines
above it in the same file. Unset, blank, misspelt and unrecognised all resolve to
`off`. Billing fails open on purpose because its worst case is spending 4¢; this
switch's worst case is a page telling the owner he does not own books that are on
his shelf.

#### ✅ The phase-1 gate — MEASURED 2026-09-06, both instances, IDENTICAL

The gate is *"the route's plan on the live snapshot equals the script's plan on
the same CSV"*. It was measured without waiting for a bearer token, by planning
**both ways** over the live D1s — the script's inputs (disk CSV + the live
cross-repo canon) against the route's (the published URL + the build-generated
canon):

| | MAIN | padhard |
|---|---|---|
| works / audiobook rows | 411 / 1089 | 677 / 1089 |
| matched | 122 (114 exact, 8 containment) | 119 (119 exact) |
| edition upserts / stales | **127 / 0** | **123 / 0** |
| rung upserts / stales | **190 / 0** | **140 / 0** |
| series with rungs | 31 | 44 |
| **script plan vs route plan** | 🟢 **byte-identical** | 🟢 **byte-identical** |

Two things that equality rests on, both re-measured the same day:

- **Transport equivalence.** `https://audiobooks.heygabi.ai/catalog.csv`
  (1,408,735 bytes, `ETag "4d4d09ade4b45fb1baa48ab7880b7a34"`) and
  `audiobook_catalog/site/catalog.csv` both parse to **1089 rows**, and the two
  row arrays are **deep-identical** — the parser skips `\r`, so CRLF-vs-LF is the
  only difference in the bytes and none at all in the rows. §3.2 of the design
  asserted this; this is it re-measured against the built code.
- **No canon skew today.** §2.4 warns that the route's series canon is as fresh as
  the last DEPLOY while the script's is as fresh as the last `git pull` of
  catalog-platform, *and that when they disagree the route is the stale one*. Both
  currently hold the same **6 spellings across 3 entries**, which is what
  `/api/health`'s `seriesCanonEntries: 6` reports. **A divergence during shadow is
  most likely to be this** — diagnose it, do not wave it through.

⚠️ **What this equality does NOT prove: that the deployed Worker ran.** It proves
the planner produces the same plan from the route's inputs as from the script's,
which removes every variable except the Worker's own D1 reads and the guards. The
remaining proof is an `audiobook_sweep_run` row — see the runbook.

Note the plan is *entirely upserts, zero stales, on both instances*: STEP 11 has
already written everything, so the first enforcing run would change no values and
write **zero** `change_log` transition rows. That is the expected steady state,
not a coincidence.

#### Where the design was wrong or silent, measured against the code

1. 🔴 **§3.3 and §4.3 assume the parsed ROWS are cached, and migration 0470 —
   exactly as §9 step 6 specifies it — caches only the `etag`, the `fetched_at`
   and the `row_count`.** So *"the on-add hook must never fetch 1.4 MB; it reads
   the cached snapshot"* has nothing warm to read. **The scoped run therefore
   fetches, conditionally, like the cron.** §4.3's objection was that fetching
   would slow the add — `ctx.waitUntil` already answers that, because the response
   has gone out before any of this starts. What is really spent is one conditional
   GET per book added, against a cron that fetches six times a day regardless.
   **A KV row cache is the follow-up**, deliberately not built here: a new binding
   on both instances is its own change, and shadow had to land first.
2. ⚠️ **§4.4's *"collect work ids and fire one `associateWorks(ids)` at the end of
   the batch"* is not implementable in `routes/ingest.ts`.** Measured: that file
   has exactly ONE route and it creates ONE work per REQUEST, so the loop lives in
   the external importer and a Worker invocation never sees a batch begin or end.
   The deferral is real; the batching is the cron's. If that route ever grows a
   multi-row body, that is where the batched call belongs.

And one place phase B went **further** than the design. §2.3's *"the plan is DATA,
not SQL"* was read in phase 0 as *two renderers over one plan*. It is now **one
statement list** — `audiobookSweepStatements` in `@lc/db`, as `{ sql, binds }` —
which the Worker binds and `scripts/lib/audiobook-sql.mjs` renders by substituting
`lit()` for each `?`. The planner still returns rows for exactly the reason §2.3
gives; what it does not follow from is that each caller should keep its own copy
of *which columns a sweep writes and in what order*. **The script's rendered bytes
did not move**, and the whole-string test in
`scripts/test/backfill-audiobook-holdings.test.mjs` passing unchanged is what
proves it.

#### The audit trail — transitions only

`change_log` gained the entity `'audiobook_holding'` (0120 carries no CHECK, so
widening the union is the whole migration). `entity_id` is the **work id**,
`changed_by` is NULL, `changed_how` is `'auto'`, and the note names the
**trigger** — `audiobook sweep (cron)` / `(on add)` / `(admin)`. ⚠️ That last
detail is the fact worth keeping: it is the only way to tell later whether the
hook is working or the cron is quietly carrying the whole feature.

🔴 **One row per work whose association CHANGED, never one per upsert.** The sweep
touches every live row six times a day; a row per upsert would be thousands a day
in a table a person is meant to read, and would bury their own edits. In steady
state it writes **nothing**. The audit rows go in the **same `db.batch()`** as the
mutation, per `changes.ts`.

**Commits:** `3d2d62e` (migration 0470) · `9ba4beb` (the D1 writer + one
rendering) · `a37153b` (the run wrapper + the four guards) · `ce281a9` (the admin
verbs) · `42a0024` (`/api/health`) · `b378a27` (the second cron, both blocks) ·
`1d4a80e` (the on-add hook) · `235010f` (shadow, both instances).

#### ➡️ This pattern was reused the next day, and it has its own file

**2026-09-06:** the two STANDING AUDITS — `scripts/check-cover-health.mjs` and
`scripts/audit-series-aggregates.mjs`, **#5** and **#6** of the platform
inventory's ranked list — became routes and a daily cron on the same shape: a
runner that never throws, an `empty-read` guard, a run row, an additive
`/api/health` key, a `manageUsers` admin verb, and a toml-reading cron test.

⚠️ **They are filed separately, in [`audit-routes.md`](audit-routes.md), not
here** — one fact, one home. Neither audit has anything to do with audiobooks,
and a reader looking for *"why does `detail.coverHealth` say `failed`"* must not
have to know the pattern was born in an audiobook section. What belongs here is
the pointer, and the three ways they DIFFER from the sweep above: they **write
nothing, ever**, so there is **no mode ladder** and **no `dryRun`**, and their
run table (`audit_run`, migration 0480) is **generic** rather than sweep-shaped.
Operating them: [`../access/audits.md`](../access/audits.md).

### 4.13 🔴 ONE TICK, TWO HALVES — `series_volume` rides the same cron — 2026-09-05

**The ask.** Platform inventory §7 row **#2**: `backfill:series-volumes` reads
the **same** `catalog.csv` the sweep above already fetches every four hours, so
*"once the CSV fetch and the shared parser exist, this costs one function"*. The
row ends on the reason it is worth doing rather than merely cheap: **two
audiobook-derived tables that fall out of step is a worse bug than either being
stale.**

#### What moved, and what deliberately did not

| | Where it lives now |
|---|---|
| The decisions (rung 1, the sibling catalog) | `packages/core/src/series-volumes.ts` — `planSeriesVolumes`, returning ROWS |
| The SQL | `packages/db/src/series-volumes.ts` — ONE rendering, as `{ sql, binds }` |
| The `lit()` substitution both scripts render with | `scripts/lib/sweep-sql.mjs` (lifted out of `audiobook-sql.mjs`) |
| The tick | `apps/worker/src/lib/audiobook-sweep-run.ts`, inside the existing run |
| 🔴 Rung 2 — Open Library | **STAYS in the script.** One serial HTTP call per work carrying an OL id, with a politeness delay: a cron tick's whole subrequest budget spent on the smaller half of the answer |

🔴 **The script is not retired**, for the three reasons §4.11 already gives, plus
a fourth: it is the only caller that has rung 2 at all.

#### ⚠️ The fold here is `normaliseTitle` ALONE — and that is not the sweep's fold

Phase 2 of `planAudiobookSweep` folds `normaliseTitle(canonicalSeries(name))`.
This half folds `normaliseTitle(name)` and nothing else, exactly as the script
has since 2026-08-10. **They are deliberately different and must not be "made
consistent" by somebody tidying**: `series_volume` rows join `work.series` **by
name** at read time, so widening the fold would silently re-file existing rows
under a different series name on both instances. If that widening is ever wanted
it is a measured change of its own, with a row count beside it.

#### The mode, the guards, and the one thing that is per-half

🔴 ~~**No second mode variable.**~~ **Superseded 2026-12-01: this half has its own
switch, `AUDIOBOOK_SERIES_MODE`.** The argument here was that a second one allows a
state nobody can read off `/api/health`; that state is published now, and the
reasons for the split are in §4.14.

The four guards cover it, and three of them for free: this half is planned
**downstream** of guard 1 (zero rows), guard 2 (>3% drift) and guard 4 (zero
WORKS), so each refusal returns before it is ever reached. **Guard 3 it gets in
its own form** — a SCOPED run plans NONE of it, because a `series_check` row is a
per-series claim that *a source was consulted*, and a run that looked at one book
has consulted nothing about the rest of the catalogue. The on-add hook therefore
records `seriesVolumes: { planned: null, detail: "scoped run — the cron owns this
half" }` and the cron does the work.

⚠️ **The two halves share a TICK, not a FATE.** Each is planned and applied in its
own `try` and its own `db.batch()`, so an unreadable `series_volume` records a
phrase and leaves the holdings the work pages draw from untouched.

#### ⚠️ There are NO `change_log` rows for this half, and that is a decision

The audiobook half writes one audit row per work whose association changed. This
one writes none, and the reason is structural rather than lazy:

| | |
|---|---|
| `change_log.entity_id` is **`INTEGER NOT NULL`** (0120) | a series is **named**, not numbered |
| `series_volume.id` exists but is unknown at upsert time | and `last_insert_rowid()` is only correct on an upsert's INSERT path — on the CONFLICT path SQLite leaves it at whatever the previous statement set, so the audit row would be filed against **somebody else's book**. A wrong audit row is worse than none |
| The closest precedent agrees | `audiobook_series_holding`, the other series-keyed table the same sweep writes, logs nothing either |
| The audit trail already exists | `series_check` records per series that a source was consulted, when, and what it said — in the SAME batch as the volumes — and `audiobook_sweep_run.detail_json.seriesVolumes` records what each tick decided |

🔴 **What would change it:** widening `entity_id` to TEXT, or an `entity_key`
column. That is a migration with its own review on a table every panel reads,
and nothing today needs it.

#### The parity check — measured 2026-09-05, both instances

The script's `--remote` dry run against the planner run over the **route's**
inputs (the published CSV over HTTP + the Worker's own `SELECT … FROM work ORDER
BY id`, which has no `WHERE series IS NOT NULL`):

| | MAIN | padhard |
|---|---|---|
| audiobook rows / work rows | 1089 / 411 | 1089 / 677 |
| series | **139** | **313** |
| the sibling catalog knows / never heard of | **32 / 107** | **44 / 269** |
| volume upserts / check upserts | **190 / 139** | **140 / 313** |
| statements (rung 1) | **329** | **453** |
| volumes not seen before | **69** | **140** |
| manual rows skipped | 0 | 0 |

**Every figure identical on both sides.** padhard's whole printed output is
byte-identical before and after the conversion; MAIN's differs in exactly one
line, deliberately:

```
- ok  The Hunger Games  ours→5  theirs→-Infinity  0 new  ⚠️ tops out BELOW our top
+ ok  The Hunger Games  ours→5  theirs→-           0 new
```

⚠️ **That was a bug being printed, not a fact.** `-Infinity` is `Math.max()` over
an empty set: the sibling catalog KNOWS *The Hunger Games* and numbers none of
its rows, so there is no top to compare and the "tops out BELOW our top" warning
was untrue. (MAIN's total statement count also moved 330 → 329 between the two
runs because three Open Library fetches failed on the second — rung 2's network,
not this change.)

#### 🔴 A finding the deploy produced: THE CRON HAS FIRED

§4.12 and the runbook both say *"no `audiobook_sweep_run` row exists yet on
either instance"*. **That is no longer true.** Measured 2026-09-06 05:07 UTC on
both `/api/health`:

| | MAIN | padhard |
|---|---|---|
| `lastRunAt` / `lastFinishedAt` | `04:23:18` / `04:23:19` | `04:23:12` / `04:23:13` |
| `trigger` · `state` | `cron` · `shadow` | `cron` · `shadow` |
| `snapshotRows` · `snapshotAgeHours` | 1089 · 0.7 | 1089 · 0.7 |

So the four-hourly tick is real, it is landing rows, and the shadow-tick count
toward the ≥42 gate has started on both instances.

#### The live counts, and what they say

`/api/health` → `detail.audiobookSweep.seriesVolumes` also carries what the
tables actually hold. Measured the same minute: **MAIN 159 volumes / 84 series
checked; padhard 0 / 0.** Against plans of 190/139 and 140/313 — so both tables
are behind the CSV, and **padhard's have never been written at all**. That is the
size of what enforcing this half would land, and it is the reason it was worth
converting: nobody was running the script on her instance.

**Commits:** `e1e5755` (the shared planner + the one rendering) · `8cbdc40` (the
script becomes a thin caller) · `b2c9931` (the cron half, the health key and the
guards). Deployed to both 2026-09-06 — MAIN `6ed4a22b`, friend `c57c5173`.
Operating it: [`../access/audiobook-sweep.md`](../access/audiobook-sweep.md).

### 4.14 🔴 READY TO REPLACE STEP 11 — the guards, the flip, the way back — 2026-12-01

> **Last verified: 2026-12-01**, on recorded rows and the recorded CSV of both
> instances, not on the live Workers: with this code the plan is the measured one,
> statement for statement (main **352**, padhard **300**, and identical to what
> STEP 11's script renders). ⚠️ **NOT verified:** a deployed tick with this code, an
> enforcing tick anywhere, the admin overrides with a real bearer token.
> **Both instances are still `shadow`. The flip is the owner's decision.**

**What changed, and why.** STEP 11 re-plans and heals on every run. The sweep could
not: a conditional GET skipped the plan whenever the CSV stood still, so an edited
title, a new alias, a deferred ingest or a failed batch would have waited for the
sibling catalog's next publish. Now **no run sends `If-None-Match`** (cron, admin,
on-add, every mode; about 1.6 MB each). The etag is kept as information only.

| Guard | Refuses with | Let ONE admin run past it |
|---|---|---|
| no rows parsed | `empty snapshot` | — |
| one of the seven columns the sweep reads is missing (year, genre and desc are not among them) | `header`, naming it | — (it is a code change) |
| >3% fewer rows than the last successful full run | `drift`, both numbers | `{"acceptRows": <exact count>}`; a full run that then succeeds re-baselines |
| no works read | `empty-read` | — |
| under 95% of the works of the last successful full run | `short-read`, both numbers | `{"acceptWorks": <exact count>}` |
| stale marks on more than the larger of **5 rows and 10%** of the live editions, or of the live rungs | `stale cap`, both numbers; **nothing at all is written** | `{"allowStale": true}` |
| an on-add run stales nothing | (a type, in the planner) | — |

- The refusal's `detail` says which flag and which number. Flags are strict (a
  string is no override), admin-only, one run, one guard each; a real shrink can
  need two of them in the same request.
- They hold in `shadow` and in a dry run as well, so a rehearsal shows what a real
  tick would refuse.
- **The snapshot row** (etag, row count) is written only by a full run that
  succeeded: after the holdings batch in `enforce`, after the plan in `shadow`.
  Never by an on-add run, a dry run, a refusal or a failed batch. A replay still
  does not re-stamp it. A baseline that cannot be READ fails the tick.
- The works baseline is `plan.workCount` of the last successful full row in
  `audiobook_sweep_run`; no column, no migration.

**The series half has its own switch, `AUDIOBOOK_SERIES_MODE`** (off | shadow |
enforce, fails closed, `"shadow"` in both `[vars]`). Enforcing the holdings must
not start something new: this half writes tables STEP 11 never wrote, `series_check`
has no guard for a hand-made row, and it skips the series canon. It is capped by
`AUDIOBOOK_SWEEP_MODE` (a shadow tick writes nothing) and runs last; the holdings
half does not read it, and `state` is the holdings' verdict alone.

**Is it alive?** `/api/health` → `detail.audiobookSweep.fullTick`:
`hoursSinceSuccess` climbs when full ticks fail and when none fires at all (over 9
is two missed ticks); `lastAttemptState` / `lastAttemptDetail` say which and why
(`running` from hours ago = killed). On-add runs and dry runs count for neither.

**The flip** (holdings only; the series line stays `"shadow"`):

1. `AUDIOBOOK_SWEEP_MODE = "enforce"` in **both** `[vars]` and `[env.friend.vars]`,
   and the pinned test in `apps/worker/src/lib/audiobook-cron.test.ts`, in one
   commit of its own.
2. `npm run deploy:both`, well clear of `:23` on a four-hour mark (UTC). Both
   `/api/health` must answer `mode: "enforce"`, `seriesVolumes.mode: "shadow"`.
3. **Look first:** `POST /api/admin/audiobooks/sweep` with `{"dryRun":true}` on both.
   Expect `state: "shadow"`, `editionStales` and `rungStales` near 0, the upserts
   equal to the last shadow row's. A `failed` here is what the tick would do.
4. **The first real tick** (`:23`): `state: "applied"` on both, `written.statements`
   as in the dry run, `editionsLive` / `rungsLive` unchanged.
5. STEP 11 keeps running until the owner retires it; both writing is safe, the rows
   are the same.

**Rollback:** `AUDIOBOOK_SWEEP_MODE = "shadow"` (or `"off"`) in both blocks and the
test, `npm run deploy:both`. Nothing is undone and nothing needs to be: rows are
marked, never deleted, and STEP 11's script
(`npm run backfill:audiobooks -- --remote --commit`, and `--friend`) rewrites the
whole state. ⚠️ If STEP 11 has been retired by then, turn it back on first.

---

## 5. Why the series list filters in the browser

`CollectionPage` pushes every decision to SQL, and its comment explains why: it
holds one page of a 157-row catalog, so a client-side sort would order the page
rather than the collection.

`/api/series` is the opposite shape. It returns **every** series in one response,
because computing completeness needs all the rows anyway. There is no page to be
wrong about, and a round trip per keystroke would re-run five queries and a
group-by to filter a list the browser already holds. So the search box is instant
and needs no debounce.

**The day this list wants paging is the day the endpoint should page** — not the
day the filter moves to the server.

### 5.1 Sort defaults to name, and must keep doing so

"Most missing first" looks like the more useful default and is not: it reorders
itself every time a book is bought or a source is consulted, so a list you cannot
form a habit about has to be read end to end every time.

⚠️ Every comparator falls back to the name. Twelve of 27 series hold exactly one
book, so "most books" leaves a dozen rows tied, and `Array.prototype.sort` is
stable only *within* one call — without the tiebreak the tied block reshuffles as
you type.

`audio` sorts **fewest** first: the useful question is which series you have on
the shelf but not in your ears.

---

## 6. Traps

- **⚠️ Migrate before deploying.** `/api/series` now selects from
  `audiobook_holding`. Deploying first makes **every** series request a 500 —
  both the list and every detail page. Migrations 0003 and 0005 each carried this
  same trap; it is the one that keeps recurring here.
- **`audiobook_holding` is deliberately NOT in the export.** `packages/db/src/export.ts`
  carries "every table that holds a decision"; this one holds a cache. Adding it
  would also add a second 500 surface before the migration lands.
- **⚠️ A worktree cannot find the sibling catalog.** `scripts/lib/audiobooks.mjs`
  resolves `ROOT/../audiobook_catalog`, which in
  `library_catalog/.claude/worktrees/<name>` is three directories too deep.
  `loadAudiobooks()` then returns `[]` — a zero-row read that looks exactly like
  "the sibling catalog knows nothing". Set **`LC_AUDIOBOOK_ROOT`**. The backfill
  now refuses to run on zero rows rather than marking every holding stale.
- **A worktree also has no `node_modules`,** and Node resolution walks *up* — so
  `@lc/core` silently resolves to the **main checkout's** copy. `npm run typecheck`
  then validates code you did not write and misses code you did. Run
  `npm install` in the worktree first. Seen 2026-08-10: a typecheck reported
  errors in `PeoplePage.tsx` from another session's uncommitted work.
- **Four processes were listening on one dev port.** With several agents running,
  `netstat -ano | grep ":8795 "` showed four LISTENING rows and every request
  hung with no log line. `wrangler dev` says "Ready on" regardless. Pick a port
  and *check it is free first*.
- **`.fmt` is not `.mark`.** `.mark` is `position: absolute` from its first life
  in the corner of a cover, and every inline use since has had to undo it. The
  format chips are their own class for that reason.

---

## ⚠️ A board book is `hardcover` — standing rule, 2026-08-13

Owner: *"consider all board books hard cover since theyre physically hard."*

**So `format = 'hardcover'` for every board book, without exception.** The reason is
physical and needs no lookup: board pages and a rigid case are what a board book
*is*. This resolves a question that had been left open rather than guessed.

⚠️ **It is a correction to two defaults that both point the wrong way for this
shelf**, and neither announces itself:

| Where the wrong value comes from | What it does |
|---|---|
| `edition.format` has `DEFAULT 'paperback'` (migration 0001) | anything created without naming a format lands as paperback |
| The scan path's own convention — *"a scanned book is recorded as a paperback until someone says otherwise"* | every scanned board book, and this house is full of them |

**Corrected on the day the rule was made** — 10 editions moved `paperback` →
`hardcover`: the six Autumn Publishing *My First* board books, and *There's a Mouse
About the House!*, *Don't Tickle the Dinosaur!*, *Richard Scarry's Busy Busy Farm*
and *Who Goes Roar?*.

⚠️ **Applies going forward to anything that creates an edition without a person
choosing** — `AddWork`, the scan-add path, and any importer. A board book arriving
through those still lands as `paperback` today; the rule says it should not. Fixing
the *default* is not right either, since most non-board books really are paperback —
so this wants the **edition picker** (`docs/FABLE5.md` §4.2a) or a format question at
intake, not a changed default.

⚠️ **One book was NOT changed on evidence**: *There's a Mouse About the House!* is a
Richard Fowler **lift-the-flap**, and a lift-the-flap is not necessarily board — it
was included above because the owner's rule is unconditional, but if it turns out to
be a paper-paged flap book, that one row is wrong. Checkable only from the physical
copy.
