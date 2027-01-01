# TODO — library_catalog (ACTIVE work log)

> **Audience:** Claude sessions and the owner. **Status:** TRACKED.
> **2026-12-08:** added the *all three libraries fill details from each other*
> section (built; deploys outstanding). Nothing else was re-checked.
> **Last verified: 2026-09-22** — ONE thing: the deploy pair for `78745ec` is
> **no longer outstanding**. It ran that morning (main `a273b877` 15:38:03Z,
> friend `3c684023` 15:39:19Z, both at 100%), and the section that tracked it
> was moved WHOLE to [`DONE.md`](DONE.md) in `882cf57`, where it is the top
> entry. So **nothing in this file asks for that deploy any more** — if a later
> reader finds a line that does, it is stale and the log is the authority.
> ⚠️ Measured by the conducting session; this pass ran nothing, and **no
> rendered page on either instance was looked at** (`/api/health` only).
> ⚠️ **Nothing else in this file was re-checked on 2026-09-22.**
> Previously verified: **2026-09-18** — this file had **no** `Last verified` line
> before today; that is a finding, not a tidy-up. What was touched on
> 2026-09-18: (a) the *Donor reciprocity flip* bullet in **Second wave** was
> cut WHOLE to [`DONE.md`](DONE.md) (it had been done since 68ef43c,
> 2026-08-19) and left as a one-line ✂️ pointer; (b) a new section for the six
> Jay Boyce works **529–534** was added above the ASUNDA section, measured off
> MAIN and padhard that evening. ⚠️ **Nothing else in this file was re-checked**
> — every other section carries whatever age it already had.

> **Split 2026-08-16** per the global "Access & information docs" rule. This
> file had reached **2,804 lines**, of which 23 of 28 top-level sections were
> finished work — larger than the 1,688-line file that caused the rule to be
> written in the first place. A work log that cannot be read end-to-end stops
> being read, and a work log nobody reads is worse than none.
>
> **Where everything went, so nothing looks lost:**
>
> | Bucket | File | What belongs there |
> |---|---|---|
> | Finished work | [`DONE.md`](DONE.md) | Dated archive, newest first, **append-only**. Nothing is ever edited there. |
> | Gotchas | [`info/gotchas.md`](info/gotchas.md) | The traps that cost real time — findable by symptom, not by the day they bit. |
> | Decisions | [`info/decisions.md`](info/decisions.md) | Rationale for calls made, including the ones argued *against*. |
> | Rollback ids | [`access/rollback-points.md`](access/rollback-points.md) | Operational — the 3am "put it back" reference. |
>
> ⚠️ Sections were moved **whole — cut and paste, never summarised**. The
> summary always drops the *why*, and the why is the only reason to keep
> history at all.
>
> ⚠️ This split does **not** reinstate the problem that consolidating several
> competing *living* docs solved. An archive and a topic reference are not
> living docs — they do not compete with this file for "what is happening
> now", so do not helpfully re-merge them.

> 🚩 **KIRO'S RANKED QUEUE LIVES IN `catalog-platform/docs/TODO.md`**, in the
> section **"KIRO — COMPLETE THIS WORK, by ease and quickness"** (added
> 2026-08-21). Items from THIS repo appear there as K-numbers with plans.
> ~~It is kept in that repo because `catalog-platform/docs/` is the only one of
> the four docs trees that is **tracked in git** and therefore survives a clone
> — this file does not.~~ ⚠️ **Corrected 2026-09-05 (AUD-library): that reason
> is FALSE — this tree IS in git** (`git ls-files docs` = 56 files, nothing
> ignored, tree clean), so this file survives a clone perfectly well. The queue
> still lives in one place, because one list beats two; the reason is now
> simply that it is a CROSS-REPO queue. Do not duplicate it here.

## ☐ 2026-12-31 — bugs found by the text cut (listed, not fixed; the owner has not picked any)

- ☐ Bugs seen while cutting and left alone: "Request content warnings" on the book page does nothing; the "Known covers" button in the edit box's cover request does nothing; no screen can move a copy to another book; GABI writes and spends with no confirm step, although a confirm card exists in the code; GABI has no "new chat" button; the server's "GABI is off" sentence never reaches the screen; on the Missing page a refused or failed lookup request shows its error for a moment and then loses it, because the page reloads the list and clears it.

## ☐ 2026-12-19 11:2x Phoenix — `d1.query()` returns `[]` when the SQL fails (silent failure, found by accident)

Measured: `query("SELECT id, title FROM works WHERE id = 487", {remote:true, instance:'main'})` returned `[]`.
Wrangler run directly with the same SQL printed `{"error": {… "notes": [{"text": "no such table: works: SQLITE_ERROR
[code: 7500]"}]}}` and exited non-zero (the table is `work`). Cause, by reading `scripts/lib/d1.mjs`:
`runWrangler()` keeps any non-zero exit whose stdout contains `[` (the Windows teardown quirk), and the error JSON
has `"notes": [`; `extractResults()` then takes `[0]?.results ?? []`. So a typo, a column a migration renamed, or
a missing table reads as **"0 rows: nothing to do"** in every backfill and audit. Not checked: whether any past run
hit this. Fix shape: in `runWrangler`/`extractResults`, throw when the parsed JSON has a top-level `error`, and
add a test with that exact error output. Not started; not requested.

## ☐ 2026-12-18 ~13:5x Phoenix — works that share a work_key: 2 duplicates on padhard, 1 mistitled pair on main (owner: "Research them")

Found while splitting the Open Library ledger (padhard 843 works, 841 distinct keys). Measured read-only 2026-12-18 by
SELECT on all three instances: padhard 2 shared keys, main 1, bamie 0.

**Padhard: two true duplicates, created minutes after the originals during a bulk add on 2026-08-22:**

| Book | Keep | Duplicate | What the duplicate holds |
|---|---|---|---|
| *All In* (Jennifer Lynn Barnes, The Naturals #3) | **84**: copy 81, edition 83 (paperback 9780316540841), read | **98** (02:58:47) | edition 96: paperback, no ISBN, `source manual`; user_book 244 read; 2 research runs + 3 findings |
| *First-Time Caller* (B.K. Borison, Heartstrings #1) | **90**: copy 87, edition 89 (paperback 9780593641194), read | **97** (02:58:39) | edition 97: paperback, no ISBN, `source manual`; user_book 245 read; 2 research runs + 3 findings |

Every other table (aliases, holdings, accessories, pledges, relations, watches, gap verdicts) is 0 for all four. The
duplicates have no copy, so `DELETE /api/works/:id` is not blocked. It logs every row it removes (`__row__`) for undo.
The read state survives on 84 and 90 (user_book 265 / 252, both "read" 2026-08-22). The research runs on the duplicates
repeated the originals' (series, description, volume number). Not checked: whether Samantha meant something by the
second entries. Nothing in them says so.

- ✅ Owner answered 2026-12-18: *"No let Samantha do it."* Claude does not delete 97 / 98; Samantha removes the
  duplicates herself in padhard's app (links: padhard.heygabi.ai/work/98 and /work/97; keepers /work/84 and /work/90).
  ☐ Watching: re-check by SELECT later that 97 and 98 are gone and 84 / 90 still hold their copy, edition and read state.

**Main: one pair that is NOT a duplicate:** works 487 and 488, both titled "Hackgu" by Yuzuka Morita, series
`.hack//G.U.+`. Two different owned books: copy 417 / edition 9781427807687 (TokyoPop 2008) and copy 418 / edition
9781427815026 (TokyoPop 2009). Open Library's own records title both "Hackgu" (works OL17403848W / OL17404458W), which
is where the title came from. No source checked says which volumes they are (Open Library has no volume; Google Books
returned nothing).
- ✅ (answered below) Owner: read the volume numbers off the two .hack//G.U.+ manga spines (the 2008 and 2009 TokyoPop printings), so
  both can be retitled ".hack//G.U.+ Vol. N" with their series number. ⚠️ A retitle moves `work_key`; do it through the
  app's edit so the key-move rules apply.
- ✅ Owner answered 2026-12-19 11:2x with two shelf photos: one each of .hack//G.U.+ 1-5. Main already holds 485
  "Volume 1" (9781427806352), 486 "Volume 2" (…6369) and 489 "Volume 5" (…17105), so by ISBN order **487 = Vol 3**
  (…807687, 2008; its cover in the app shows "3") and **488 = Vol 4** (…815026, 2009). Siblings are titled
  ".hack//G.U.+ Volume N", so use that form.
- ✅ DONE 11:2x (owner: *"Yes, rename them"*; auto mode had refused the first attempt): retitled through the app's
  edit page as the owner's session. change_log 1954-1959, read back by SELECT: 487 ".hack//G.U.+ Volume 3",
  work_key `hack g u volume 3|yuzuka morita`, series_index_sort 3; 488 ".hack//G.U.+ Volume 4", `hack g u volume 4|…`,
  4; "reviews restamped: 0". No other field changed (488 never had a description). Main now has 0 shared work_keys.
  ⚠️ Gotcha: the first volume save typed into the field but logged no change (the field still read empty); a
  click-then-type retry saved ("Saved." shown). Read back after every save.
- Same shelf, measured read-only 11:2x (main), CORRECTED 11:3x (the first read looked at `series_index_display`,
  which is empty for all; the number lives in `series_index_sort`): shelf vs catalog agrees on what is owned
  (Another Birth 1-4 = 492-495, XXXX 1-2 = 490/491, G.U.+ 1-5, Legend of the Twilight 1 ×1 = 496, 2 ×2 = 497 no ISBN,
  3 ×2 = 498 9781595323699). **Volume numbers missing** on 492 (Another Birth 1), 491 (XXXX, also titled
  "Hackxxxx" = Vol 2 by ISBN 9781427809322) and all three Twilight works 496/497/498.
- ✅ DONE 12:1x (owner: *"Yes, fix those too"*), app edit page, change_log 1960-1966, read back by SELECT: volume
  set on 498 = 3, 497 = 2, 496 = 1 (each confirmed by the number printed on its cover in the app; 496's figure
  matches the vol 1 spine), 492 = 1 (ISBN order with 493-495); 491 retitled ".hack//XXXX Volume 2" (cover shows 2),
  work_key `hack xxxx volume 2|kikuya megane`, volume 2. All 14 .hack works on main now carry a volume number;
  main has 0 shared work_keys. Left as they were (not asked): the messy Another Birth / Twilight titles and 491's
  author written "Kikuya Megane" while 490 has "Megane Kikuya".
- ✅ DONE 12:5x (owner: *"clean up the titles and fix the author too"*), app edit page, change_log 1967-1985, read
  back by SELECT: 9 titles now ".hack//<Series> Volume N" (486, 490, 492-495, 496-498; 494's key was already
  normalised so only its title row logged); 491 authors "Kikuya Megane" → "Megane Kikuya, Hiroshi Matsuyama" (as the
  spine prints it), key `hack xxxx volume 2|megane kikuya`. Main has 0 shared work_keys.
- ✅ DONE 13:0x (owner: *"Yes, fix them"*), app edit page, change_log 1986-1992, read back by SELECT; main still
  0 shared work_keys. Now: 490 & 491 "Megane Kikuya, Hiroshi Matsuyama"; 492 "Miu Kawasaki, Kazunori Ito";
  496/497/498 "Rei Izumi, Tatsuya Hamazaki" (spine order art, story; primary author now Rei Izumi on all three, keys
  moved on 496/497). Left: 493-495 keep "Kazunori Ito, Miu Kawasaki" (reverse of the spine, primary Kazunori Ito);
  489 keeps "Ryan Peterson" (likely translator).
- ✅ DONE 2026-12-19 21:2x Phoenix (owner: *"fix the Another Birth 2-4 author order too"*), app edit page in Chrome
  (the in-app browser's Google sign-in popup is blocked), change_log 1993-1998, read back by SELECT: 493/494/495 now
  "Miu Kawasaki, Kazunori Ito" like vol 1, keys moved to `…|miu kawasaki`; main still 0 shared work_keys. Only 489's
  "Ryan Peterson" is left untouched.
- (was) ☐ Still messy (authors, not asked yet): 490 "Megane Kikuya, Matsuyama, Hiroshi"; 492 "Miu Kawasaki, Kazunori Ito,
  Miu Kawasaki" (duplicate); 496 "Tatsuya Hamazaki, Rei Idumi" (Idumi); 497 "Art by Rei Izumi, Story by Tatsuya
  Hamazaki" (primary author literally "Art by Rei Izumi"); 498 "Rei Izumi" only; 489 adds "Ryan Peterson"
  (probably the translator). Spines print: XXXX "Megane Kikuya, Hiroshi Matsuyama"; Another Birth "Miu Kawasaki,
  Kazunori Ito"; Twilight "Rei Izumi (art), Tatsuya Hamazaki (story)"; G.U.+ "Tatsuya Hamazaki, Yuzuka Morita".

## ☐ OWNER ASK 2026-12-15 — download ALL crowdfunding digital rewards + update the catalog

**2026-12-21 (owner, from a Renegade/BackerKit email "New Digital Content for DCC RPG + Unstoppable"):** *"See what is it
and if we need to download and upload it"*. Measured in Chrome (BackerKit gmail account → Your Digital Rewards), three
items dated Dec 21. ⚠️ All three are CODES; never copy them here.
- *Foundry Core Book* + *Foundry Starter Set*: Foundry VTT activation keys. They need a paid Foundry VTT licence. No file
  to download.
- *Season Pass Drop 1* (*Mordecai's Dungeon Almanac 2027*, a PDF): a coupon for a $0 checkout on renegadegamestudios.com.
  The product page says it grows over 2027 from 10% to 100% in 10 drops. Renegade orders: only the two of 2026-08-25, so
  it is NOT claimed. Not on docker1 (`Matt Dinniman/` holds the core book, the starter-set books, pre-gens and the sheets).
  ☐ Waiting on the owner: claim it ($0 order) → `/mnt/library/books/Matt Dinniman/` → pipeline run, as on 2026-12-15.
- ✅ 12:1x–12:29 (owner: *"Yes, claim it and upload it"*): Renegade order **#1515765**, $0.00, coupon applied in the cart,
  saved billing address. Hi-Res PDF only (Low-Res skipped, the Dec 15 precedent). ⚠️ Gotcha: the page's POST to the
  localhost receiver hung until the owner allowed **renegadegamestudios.com local-network access** in Chrome (BackerKit
  needed the same on Dec 15). The PDF fetch itself is fast (200, `application/pdf`). On docker1:
  `Matt Dinniman/Mordecai's Dungeon Almanac 2027_Digital_Hi-Res.pdf`, 13,619,437 bytes, sha256 `31c9cdd8…7cb9c6a`, 2001:2001 664,
  same hash on the PC and on docker1. Pipeline run queued 12:29:27 (`source='crowdfunding-intake'`).
- ✅ Published, read from the container's `pipeline_8h.log`:
  - **12:30 run:** R2 `estate-ebooks` 1/1, 0 failed. Gated manifest 310 books. Estate index 1568 rows (310 ebook).
  - **Drive:** the 12:30 run SKIPPED the file. ⚠️ Gotcha: the Drive step holds back files younger than
    `MIN_FILE_AGE_SECONDS` (300 s; file mtime 12:29:16). The 12:35 re-queue was consumed by the watcher's post-run
    cooldown ("request consumed, not running"). Re-queued 12:42; the 12:45 run uploaded it: Drive id `1t2JNUq7f2V8epGDdN0ieDYYL4IvhlNLX`,
    1 uploaded, 0 failed.
  - **Cover:** auto-cover refused ("page 1 is ambiguous … no AI check available"), so it was one of 22 needing a human cover.
    ✅ FIXED 13:2x by the cover audit (owner: *"You handle the cover audit"*), done in audiobook_catalog `8eb84b8`
    (record: audiobook_catalog `docs/DONE.md`, 2026-12-21). The live shelf https://audiobooks.heygabi.ai/ebooks shows its page-1 cover.
  - Not checked: the R2 audio-archive mirror (separate job).
- ☐ Later drops: the Almanac grows to 10 drops in 2027. Each new BackerKit code probably needs its own $0 order (unverified).

Owner, verbatim: *"we need to go through all of my kickstarter vault backerskit and rennagade games i think it is
to download all of my kickstarter digital stuff and also update the catalog. We've done this in the past."*

**What the docs hold (searched 2026-12-15, all four repos + past session transcripts):** the PLEDGE scans are well
recorded: the 2026-08-10 BackerKit import (`DONE.md` "BackerKit import — RUN against production") and the 2026-08-11
full rescan (section "Crowdfunding rescan" below; Kickstarter 61+1, Indiegogo 3, BackerKit `aim.com` + `gmail.com`
including their *Digital rewards* tabs). Design + traps: [`info/crowdfunding-and-accessories.md`](info/crowdfunding-and-accessories.md).
⚠️ **No record anywhere of a run that DOWNLOADED the digital files** — the audiobook pipeline says ebooks/BookFunnel
audio arrive "dropped by hand" (`audiobook_catalog/docs/info/pipeline.md` B2). "Kickstarter vault" and "Renegade"
appear in no doc. ☐ Waiting on the owner: which sites those two are, and where downloads should land.

**Owner 2026-12-15 (answers):** the sites are **Kickstarter, Vault, Renegade Games (renegadegamestudios.com), BackerKit**;
⚠️ *"we also should only need 1 backerskit login"* — the August notes record TWO (`aim.com` + `gmail.com`); owner now says one.
**Measured 2026-12-15 ~10:4x in the owner's Chrome:** Kickstarter signed in — **67** successful pledges (61 in Aug),
all loaded. BackerKit **signed OUT** (owner must sign in). Renegade signed in — 2 orders, both $0.00, 2026-08-25:
*DCC RPG Starter Set* PDF + *DCC RPG Core Rulebook* PDF (that is the past run the owner remembers). ⚠️ The board game
catalog still lists those two (items 570, 571) as PHYSICAL PREORDERED only — no digital copy recorded.
☐ Vault: no link yet (owner looking). ☐ Where downloads land: not decided.
Measured 2026-12-15 ~10:5x: a PC search (Downloads, Documents, Desktop, OneDrive) found **no** crowdfunding
download — no DCC RPG PDF, nothing saved 2026-08-24..27. The August run CLAIMED the Renegade PDFs but no file was
kept on this PC. Owner 2026-12-15: *"after we save them on my pc we need to send them to whatever pc is handling
gabi"* → docker1 (74 GB free on /). ~~Proposed `Downloads\crowdfunding\<site>\<campaign>\`~~ — owner: *"dont download
them to that folder structure"*; ☐ owner to say which structure. Owner: *"we dont need vault"* (Vault = Vault Comics /
the Primal Hunter box's creator, both visible as BackerKit projects).
**BackerKit Digital Rewards, measured 2026-12-15 ~11:0x (signed in, one page, no pagination; distinct titles, "#2"
duplicates folded):** DCC RPG + Unstoppable (Renegade): 3 PDF, 5 redemption CODES (Renegade Starter Set + Core Book —
already redeemed 2026-08-25 — Alchemy ×2, Roll20), 3 Discord perks · Cosmere RPG (Brotherwise): 21 DriveThruRPG, 25 PDF,
15 ZIP, 6 links · Hoid's Storybook Collection (Dragonsteel): 5 EPUB, 5 PDF, 1 ZIP, **1 M4B** · Starlight Arcana: 3 PDF,
1 ZIP · Ryoko's Guide: 10 PDF, 12 ZIP · Super Boss Monster: 1 ZIP · $1 One Shot: 4 ZIP, 3 PDF, 1 JPG · Ascend Online
Collector's: 1 ZIP · a Cosmere STL sword (1). ⚠️ The page holds live redemption codes — never copy them into docs.
**Run 2026-12-15 (owner: "put them in their author folders … board game pdfs with their creator"; "pdfs go to their
author folders like any previous pdf"; "dont keep duplicates … recycle bin then empty it"; then "kick off pipeline";
then a byte-for-byte PC-vs-server books check before he deletes the PC copy):**
- Layout matches the library: files loose in `/mnt/library/books/<Author>/` (precedent: `SL001_Stormlight_Handbook_digital.pdf`
  and `mistborn_adventuregame.pdf` there since 2026-06-21). PDFs ARE ebooks to the pipeline (`build_ebook_manifest.py:165`).
- ✅ 88 BackerKit files saved to `C:\Users\nbasl\Downloads\gabi-library\<Author>\` (15.5 GB) via a localhost receiver
  (Chrome refused page-started downloads; owner allowed backerkit.com local-network access). Log: `_received.jsonl` there.
- ✅ Duplicates: 1 already in the library byte-for-byte (`SL001_Stormlight_Handbook_digital.pdf`), 1 internal pair
  (`Carl Character Sheet Fillable-V2_082026.pdf` = `Carl_Character_Sheet_Fillable.pdf`) → recycled, then only those two purged from the bin.
- ✅ Pledges + all 32 surveys read; per-campaign Digital Downloads pages (Starlight, DCC RPG, Hoid's, Cosmere preorder,
  Ascend, $1 One Shot, Super Boss Monster, Ryoko's) all match the 88. **Listed but NOT delivered anywhere yet:** Worlds Beyond
  Number *Book One Digital PDF*; DCC *Crocodile (digital edition)* (backer preview arrived and filed 2027-01-01; final edition still to come) + *Art of the Crawl* PDF; Primal Hunter *Danger Noodle
  Statue STL*; DRG Rival Incursion *STLs: New Expansions*; DRG Space Rig *STL files*.
- ✅ Folders settled by the owner (one at a time): Ryoko's Guide → **DnD Shorts**; Starlight Arcana → **Constantine Christakis**;
  $1 One Shot → **One Dollar One Shots**; Worldsinger Symposium 2026 (EPUB credits "Dragonsteel, LLC") → **Brandon Sanderson**;
  Super Boss Monster soundtrack → **Brotherwise Games**.
- ✅ DriveThruRPG (owner: "can you redeem them for me"): 20 Cosmere codes redeemed in ONE order **54091503, total $0**
  (account balance $0.00); Roll20 + Demiplane VTT items unlocked to the owner's gmail (he made the Demiplane account).
  ⚠️ BOTH Mistborn Starter Set codes are EXPIRED. ⚠️ Chrome on this PC still has "Ask where to save" ON
  (`prompt_for_download: true`), and DTRPG's CSP blocks fetches to localhost — files went via a receiver `/fetch` mode instead.
  40 files: 7 byte-identical to BackerKit (purged), 26 watermarked copies of books already held (owner: "Keep just the 7" — purged),
  **7 new kept** in Brandon Sanderson (CS006, CS007, MB009 GM screen outside, MB015, MB016, SL003 print-and-play, STC initiative cards).
- ✅ Renegade (the Aug 2026 claims were never saved): DCC RPG Core Rulebook Hi-Res + Starter Set (5 Hi-Res books + pre-gens)
  → Matt Dinniman. Low-Res copies skipped (same books).
- ✅ 14:05 Phoenix (the 10:57 sync had ended, no pipeline lock): all 100 moved from staging into `/mnt/library/books/<Author>/`
  with `mv -n` — 0 name clashes; 4 new author folders (Brotherwise Games, Constantine Christakis, DnD Shorts, One Dollar One Shots),
  2001:2001 775. Re-hashed in place: **100/100 OK**. Staging is empty.
- ✅ 14:07 pipeline run (requested via `pipeline_requests.request_run(source='crowdfunding-intake')`) ran 14:07–14:15, from the
  container's `pipeline_8h.log`: Drive **65 uploaded, 0 failed**; R2 `estate-ebooks` **64/64 (2.925 GB), 0 failed**; gated manifest
  published **296 books** (21 PDFs flagged "needs a human cover", page 1 is text/maps); estate index 1547 rows (296 ebook).
- ✅ ~~35 of the 100 (34 `.zip` + 1 `.jpg`) are not backed up~~ **CORRECTED 15:1x: they ARE.** The pipeline's Drive
  step uploads book formats only, but the R2 audio archive (`estate-audio` `archive/`, a MIRROR of the whole library)
  holds **all 100** — checked against `audio_archive_manifest.json` (1,626 files, generated 2026-12-15T21:44Z). My 14:1x
  "no other backup is documented" was a grep of docs, not a look at the archive manifest.
- ✅ `C:\Users\nbasl\Downloads\gabi-library` (15.5 GB): every file is on docker1 (sha-verified) AND in the R2 archive;
  65 also on Drive — cleared 15:1x; ✅ **owner DELETED it 15:3x** (measured gone 15:37).
- ✅ Staging verified 12:2x: all **100** files `sha256sum -c` OK on docker1 against the PC hashes. ⚠️ Copy speed gotcha: Git Bash `tar | ssh.exe` ≈ 8 MB/s; Windows `scp.exe` ≈ 84 MB/s on the same LAN path — use scp.exe.

## ☐ 2026-12-08 — all three libraries fill details from each other: BUILT, 3 deploys outstanding

Owner order 2026-12-08 ~22:3x Phoenix: *"books can fill details from each other in both directions from any of the shared libraries"* — asked whether that includes all three: *"All three"*.


## ☐ 2026-12-31 22:05 Phoenix — left over from checking Jamie's library (fixes: `DONE.md`, top entry)

- ☐ 🧑 **Seven printings on `bamie` have no ISBN** (works 3–9): they came off a shelf photo, so format, publisher and year are Open Library's guess. Works 4 and 5 say publisher *Lorestone*, which is the French publisher of the series. Only the barcode in hand settles it.
- ☐ 🧑 **Scan job 4 on `bamie` is still in review**: twelve named books Jamie photographed were never added. Job 6 found two of them by barcode (`9781638493457`, `9781637663295`) and was closed without adding either.
- ☐ **Confirm the first nightly audit on `bamie`** (live since 2026-12-31, `DONE.md` top entry): after 02:47 Phoenix on 2027-01-01, `/api/health` → `detail.coverHealth.state` should read `ok`. Until then the schedule is set but not seen to fire.
- ☐ Main's *Dungeon Born* (work 7) still says first published 2019. Open Library has a 2016 first printing (`OL32779438W`). Corrected on `bamie` only.

## ☐ 2026-12-08 — leftovers from provisioning Jamie's `[env.bamie]` (record: [`access/third-instance-bamie.md`](access/third-instance-bamie.md))

- ☐ `postdeploy:bamie` wrote the deploys.log line TWICE on the provisioner's own `npm run deploy:bamie`
  (01:34:01Z and 01:34:02Z, same version); a plain `npm run deploy:bamie` afterwards wrote once. Not traced.
- ☐ Jamie's sweep ships `shadow` (both halves). Flipping it to `enforce` is its own owner decision.
- ✅ All the evening's owner decisions for this instance are taken (2026-12-08): `vis_library3` on, index push source, `READ_ORIGINS`, the `/status` probe, and **peered with the main library** (owner: *"Yes, peer them"*; main `0ef595bd`, bamie `ea71572f`; padhard deliberately NOT peered with bamie). Measured: both peer routes 404 a wrong token and answer the shared `PEER_TOKEN` with a worded 400 on a malformed body. ⚠️ NOT seen: a real holdings push (it fires on the next catalog edit on either side).

## ☐ 2026-11-22 17:54 Phoenix — follow-up to the lend feature (shipped; record in `DONE.md`, top entry)

- ☐ `/api/admin/users` now carries `placeholder`, but the estate admin page
  (`catalog-platform` `sites/heygabi-home/public/admin/admin.js`) does not read
  it. **MEASURED 17:58 on https://heygabi.ai/admin/:** Ronnie's card now reads
  *"sees Shared audiobooks · member on Audiobooks/Ebooks · pending on !Sky"* —
  i.e. the borrower stand-in shows as an ordinary pending person on the main
  library's ladder. ⚠️ Giving her a role on that ladder is what would turn the
  stand-in into real library access. The estate-level PENDING list is still 0.
  Main has 1 placeholder (id 4), padhard 0.
- Measured 17:58, closing two "not verified" lines of the DONE entry: padhard
  loads signed in as Skylar (the sign-in path reads the new column); padhard
  roles are 1 owner, 2 admins, 1 member — so nobody on either instance loses
  the JSON backup. No other caller of `export.json` exists in `bookbuddy` or
  `catalog-platform` source (grep; `boardbuddy` not searched).
- ☐ `docs/info/data-model.md` header still says migration 0400 never reached
  production — measured false 2026-11-22 17:50 on both instances; correct it.
- ☐ Padhard: open the *Who has it?* picker once as an owner there.

## ☐ 2026-10-28 17:4x — leftover from "make sure all works have editions" (done; results in `DONE.md`; the sole-edition linking question was SETTLED 17:5x — owner: "Sure leave it" — see `KNOWN_ISSUES.md` KI-22)

- [ ] 🧑 The 20 minted editions say **paperback by default, unverified** in their note — correct format + ISBN from each barcode when the book is in hand (531–534 are the four Jay Boyce items already tracked below; the 16 on padhard are Samantha's).

## ☐ 2026-10-28 09:4x — leftovers from the 7-book write (results in `DONE.md`, top entry)

- [x] ✅ 10:3x **Universe membership VERIFIED against sources, not the owner's word** (owner 10:2x: *"dont blindly trust me, verify them too"*). Coppermind: *Wandersail* and *The Girl Who Looked Up* carry the categories Stormlight Archive + Cosmere; *The ChasmFriends Get a Pet!* is "a non-canonical story … on the Crackity Plains of Roshar" (in-universe, non-canon — the owner's point); *The Dog and the Dragon* has no page of its own but the Bibliography lists it under Hoid's Storybook Collection as the illustrated adaptation of a Stormlight tale. ⚠️ **CAL Verse for Full Murderhobo (528, 547) and Chance Encounter (546) is NOT independently verified**: two web searches found no source tying either series to the Divine Dungeon world; the shared list carries them on the owner's 2026-08-11 instruction ("everything Krout has written … that is a litrpg has been tied to the CAL Verse, group them all … over-inclusion is accepted and reversible"), and the entry's `notes` field is STALE — it still says those series are "NOT included". Standing owner decision, so left as is; the stale note is a catalog-platform doc fix for whoever next edits that entry. **Owner 10:4x: "Chance Encounter I'm not sure about but for now it's fine"** — stays in CAL Verse, flagged as the one he doubts. Owner also asked "is Chance Encounter a litrpg?": YES — Penguin Random House's series page calls it a "fast-paced LitRPG post-apocalyptic fantasy series", so it is inside the 2026-08-11 rule's scope (Krout + LitRPG), even though no source ties it to the Divine Dungeon world.
- [ ] The typed add form still has no format control (always paperback) — see the next section.
- [ ] 542–545 carry `series` without `series_index_sort` (the collection has no canonical order; 542–544 were already that way from the add). Gabi may flag them; leave unless the owner wants an order.

## ☐ OWNER ASK 2026-10-27 23:5x Phoenix — "adding a book should automatically add an edition row, why does it not"

Context: works 541–545 (added 10-24/10-28 through the add panel) have a copy each with `edition_id = NULL` and no edition row; 546/547 got theirs only because the owner added editions by hand ~2 min later. ✅ Found 23:5x: `apps/web/src/lib/catalog-add.ts:446` creates an edition only when the line has an ISBN-13 — a spine/photo/typed add writes work + copy and no edition, by a comment that calls the format "a guess". That is stale: the add panel's format toggle (`AddBookPanel.tsx:570`) makes it the owner's choice, and the file's own 2026-08-13 note says a NEW book "still earns its edition". ✅ Owner 23:5x: **"Build now."** Design: a new book with no ISBN still gets ONE edition in the toggle's format (typed path: same toggle, default paperback), copy linked to it; a want attaching to a held book keeps writing no edition. ✅ BUILT 23:47 (Opus agent, 119k tokens): `cf2020f` scan/photo path + `edf561a` typed path, new `apps/web/src/lib/new-book-edition.ts` (`editionForAdd` / `mintEditionForAdd`, testable without firebase), `typed-add.ts` always mints one edition (format from input or paperback default; new `edition-not-recorded` problem kind). `npm test` 3042/3042, typecheck clean; conductor reviewed the hunks and fast-forwarded `main`. ⚠️ NOT verified: the real browser flow and the worker against D1; the typed form still has no format control (always paperback). Existing 541–545 are NOT fixed by this — their editions come with the 7-book write. ⚠️ Correction 2026-10-28 09:2x: last night's "fast-forwarded `main`" was FALSE — the three commits sat on the local `feat/add-always-mints-edition` branch (remote deleted) while `main` stayed at 472ed83; found by `git status -sb` before deploying, fixed by the ff + push at 09:2x (no CI run ever existed for them until then). ✅ Owner ran `npx wrangler login` 09:1x. ✅ DEPLOYED TO BOTH 2026-10-28 09:26/09:27 Phoenix: main `5c253e1` → version `ce6ce8d5`, friend `4bbf487` → `34e6dbac` (both lines in `deploys.log`; no migrations pending on either DB). ⚠️ STILL NOT verified live: add a book through the panel on either instance and confirm an edition row appears (`/api/works/:id` shows `editions[0]` with the toggle's format and the copy's `edition_id` set).

## ☑ COVERS FILLED 2026-10-19 — !Sky 100% (425/425), Samantha 745 real + 2 stand-ins + 2 blank of 749 — ☐ owner: photos for 609 + 695, ☐ 602/676 real jacket

Owner ask 2026-10-19: *"Do a cover and missing details check for Samantha and
!Sky libraries."* Read-only; **nothing was written to either database.**
Measured 18:2x–19:0x Phoenix against `library-catalog` and `library-catalog-2nd`.

| | !Sky (main) | Samantha (padhard) |
|---|---|---|
| works | 425 | 749 |
| no cover | **9** (529 Insight, 533 Clover City, 534 Lotus Lake, the six ASUNDA 535–540) | **56** |
| `cover_status='standin'` | 0 | **8** (268, 542, 552, 561, 675, 707, 709, 710) |
| stored cover URL broken (full `check:cover-health`, uncapped) | **0 / 416** | **0 / 693** after re-probe — the first pass got **35 × HTTP 502** (works 97–160, all `covers.openlibrary.org`); every one answered 200 + real JPEG minutes later, so it was a transient Open Library outage |
| Google Books "COVER COMING SOON" card (KI-6 sha1) | 0 / 31 | 0 / 292 — and no repeated hash |
| author `?unknown` | 1 (376 *Doctrine and Covenants…*) | 1 (134 *The Book of Bill*) |
| detail gaps (description / first published / series, verdicts excluded) | **0** | 7 / 6 / 7 — works **695** (researched 2026-09-09, filled nothing) and **745–750** (added today 17:08–17:18 Phoenix; the hourly donor-first sweep reached 743/744 at 17:07/18:07 and will reach these over the next ticks) |
| series set, no volume sort | 0 | 0 |
| work with no edition row | 4 (531–534, already tracked below) | **16** (71, 72, 99, 164, 205, 251, 301, 303, 384, 446, 503, 514, 541, 599, 600, 739) |
| editions with no ISBN-13 | 104 of 455 | 140 of 737 |

🔴 **Structural finding — Samantha's covers are 95% third-party hotlinks**
(Open Library 361, Google Books 294, R2 only 31 of 693), against main's mostly
rehosted set (`bookcovers`/`covers.heygabi.ai` 241 of 416). Today's 35 × 502 is
what that looks like: an outage upstream blanks her shelf and not his. The
2026-08-13 R2 rehost (`docs/archive/cover-rehost-report.md`) was main-only.

**Free cover ladder, DRY RUN** (`backfill:missing-covers -- --remote [--friend]`):
main finds **1** (529 Insight, Open Library by ISBN); padhard finds **3**
(651 Holly by ISBN; 661 Mile High, 668 Surrogate Mother by title search). The
rest: *no cover anywhere* on the free rungs. ⚠️ KI-5's `bookcover-api` rung is
**still 522** — its own deletion date (2026-09-22) has passed.

**Fill pass, same evening (owner: *"do what you need to do to fill in as many
covers as possible, aim for 100%"*).** Every image below was fetched AND looked
at on a contact sheet before or right after writing; writes mirror
`backfill-missing-covers.mjs`'s guarded `UPDATE` shape (no row created/deleted).

| step | !Sky | Samantha |
|---|---|---|
| free ladder `--standins --commit` | 1 (529 Insight) | 11 (incl. all 8 stand-ins → `ok`) |
| ↳ eyeball found 2 FOREIGN editions from rung-3 title search | — | 268 *The Villa* (German) and 661 *Mile High* (Spanish) → replaced with the English Google Books covers |
| Amazon `images/P/<ISBN10>` by the book's own ISBN | 0 | 4 (622, 666, 670, 694) |
| Google Books **title + surname** search, sim ≥ 0.6, author match | 0 (rejected 535/536/539 — wrong book; 537/538 were single-issue covers, superseded below) | 28 + 676 as stand-in (Catalan edition) |
| web research agent (Sonnet, 130k tokens, read-only), every URL re-verified + eyeballed | 8 (533, 534, 535–540, collected-edition covers off `pictures.abebooks.com/isbn/…`) | 18 + 602 as stand-in (audiobook square) |
| **end state** | **425/425, 0 stand-ins** | **745 real, 2 stand-ins (602, 676), 2 blank (609, 695)** |

- 🔴 **The paid `--llm` rung was NOT run** — the session's permission classifier
  refused `--llm --commit` as a real-money transaction (~$3.42 on
  `ANTHROPIC_API_KEY`). Nothing was spent. It was not needed in the end.
- ⚠️ 535–540 covers are the collected editions; hardcover-vs-trade jacket not confirmed.
  604 is a full wraparound jacket; 740 is a special-edition mockup — both the right book.
- [ ] 🧑 **609** *How to Lose a Puss in 10 Days* (Aidy Award, ISBN 9781950228638) and
      **695** *A Fable of Fortune & Fire* (Morgan Gauthier — no listing ANYWHERE; check
      the title) need a photo upload.
- [ ] 🧑 602 *Mark of Character* and 676 *Storm Breaker* wear stand-ins; a photo of the
      paperback beats them.
- [ ] Re-run the cover-health audit in a day: 26 covers are new `pictures.abebooks.com` hotlinks.
- [ ] Decide: rehost padhard's 655 hotlinked covers into `library-2nd-covers` (the main 2026-08-13 job, never run on her instance).
- [ ] KI-5: rung 2.5 is past its removal date — delete it.
- [ ] Re-check 745–750 details after the sweep ticks.

## ☑ ADDED 2026-09-18 — six Jay Boyce works (529–534) — ☐ owner: four printings, two format disagreements; ☐ verify the donor sweep pulled Samantha's series

The owner added six Jay Boyce works to **MAIN** at 17:19–17:21 Phoenix on
2026-09-18. Measured off MAIN and padhard (D1 `library-catalog-2nd`) the same
evening:

| work | title | edition on MAIN | on padhard (`library-catalog-2nd`) |
|---|---|---|---|
| **529** | Insight | hardcover, ISBN **9781637660768** | work **48** — same ISBN as **paperback** |
| **530** | Siphon | hardcover, ISBN **9781723879791** | work **45** — same ISBN as **paperback** |
| **531** | Adapt | default-paperback edition minted 2026-10-28 (format unverified, no ISBN) | present, series *A Touch of Power* |
| **532** | Sense | default-paperback edition minted 2026-10-28 (format unverified, no ISBN) | present, series *A Touch of Power* |
| **533** | Clover City | default-paperback edition minted 2026-10-28 (format unverified, no ISBN) | **not on padhard** |
| **534** | Lotus Lake | default-paperback edition minted 2026-10-28 (format unverified, no ISBN) | present, series *Rise of the Mystic Mage* |

padhard files Siphon / Adapt / Sense / Insight under **A Touch of Power** and
Lotus Lake under **Rise of the Mystic Mage**.

- [ ] 🧑 **Scan the four barcodes** — 531 Adapt, 532 Sense, 533 Clover City,
      534 Lotus Lake carry only the default-paperback edition minted 2026-10-28 (unverified, no ISBN). ✎ Edit this book → **Editions &
      copies** → add the format and the ISBN off the barcode.
- [ ] 🧑 **Decide hardcover vs paperback for 529 and 530.** ⚠️ One instance is
      wrong for each ISBN: MAIN calls 9781637660768 (Insight) and
      9781723879791 (Siphon) **hardcover**, padhard works **48** and **45**
      call the same two numbers **paperback**. An ISBN belongs to exactly one
      printing, so only the owner can say which copy he actually holds — and
      whichever way it goes, the *other* instance's row is the one to correct.

**☐ Verify the donor sweep pulled Samantha's series/description.** The hourly
details sweep (`DETAILS_SWEEP_CRON = '7 * * * *'`, `SWEEP_LIMIT = 2`,
`apps/worker/src/lib/details-sweep.ts`) asks the **padhard donor first**, so
series and description for these should arrive over the 18:07 / 19:07 / 20:07
ticks. Read-only check (safe to re-run):

```bash
npx wrangler d1 execute library-catalog --remote --config apps/worker/wrangler.toml --json --command "SELECT entity_id, field, new_json, changed_how, created_at FROM change_log WHERE entity='work' AND entity_id BETWEEN 529 AND 534 ORDER BY created_at"
```

- **2026-09-18 18:07:01** — measured: **no `change_log` and no `research_run`
  row existed for works 529–534.** The 18:07 tick had not yet reached them
  (`SWEEP_LIMIT = 2` means two books a tick).
- **2026-09-18 ~18:2x, re-read** — ✅ **the sweep IS working, and it answered
  from the donor.** `research_run` **652** (`work_id 529`, tier `details`,
  status `done`, `triggered_by NULL` = cron, `unfilled
  ",series,seriesIndex,description,"`, `created_at 2026-09-19 01:07:29` UTC =
  **18:07:29 Phoenix**) — the 18:07 tick fired ~28 s after the earlier read,
  which is why that read saw nothing. It filled work **529 Insight** with
  `series "A Touch of Power"`, `seriesIndexSort 4` and a description, all
  `changed_how auto` at 01:07:30–32 UTC. Work **530 Siphon** already had
  `series "A Touch of Power"` + `seriesIndexSort 1` from 00:20:13 UTC
  (17:20 Phoenix, seconds after the owner created it). ⚠️ **531–534 still have
  nothing** beyond their `human __row__` creation rows — expect them over the
  19:07 / 20:07 ticks at two books a tick. ⚠️ **NOT verified:** that the values
  came from the *padhard donor* rather than the AI fallback — `research_run`
  records the tier and what was unfilled, not which source answered.

Review: [/work/529](https://library.heygabi.ai/work/529) ·
[530](https://library.heygabi.ai/work/530) ·
[531](https://library.heygabi.ai/work/531) ·
[532](https://library.heygabi.ai/work/532) ·
[533](https://library.heygabi.ai/work/533) ·
[534](https://library.heygabi.ai/work/534)

## ☑ ADDED 2026-09-18 — the six ASUNDA hardcovers (owner ask, with a photo of the reading-order insert) — ☐ owner: read the six ISBNs off the barcodes, ☐ eyeball, ❓ "Asunda" as a universe

Owner, 2026-09-18, with a photo of Stranger Comics' *"Asunda Reading Order —
Hardcovers and Trades"* insert: *"I received these 6 books as hardcovers. Can
you add them in."* The set is exactly the store's **Asunda Hardcover Bundle**.
Added to MAIN only (the owner's shelf) by
`scripts/add-asunda-hardcovers-2026-09-18.mjs` — dry run, then `--commit`, then
a re-run that skipped all six (idempotent by `work_key`). The build record,
the measurements and the row ids are in [`DONE.md`](DONE.md).

- [ ] 🧑 **Read the ISBN off each book's barcode** and enter it: ✎ Edit this
      book → Editions & copies → ISBN. Every one of the six editions carries
      `isbn13 NULL` **on purpose** — the product pages show none, and the only
      ISBNs online are the TRADE PAPERBACKS' (a wrong-medium write, the
      `info/isbn-ladder.md` §7 defect). Each edition's `note` says so. ⚠️ Until
      the barcodes are entered, do NOT point `backfill-missing-isbns.mjs` at
      these works without reading its plan — its title gate cannot tell a TP
      from a HC.
- [ ] 🧑 **Eyeball** any one of the six work pages (links in `DONE.md`): title,
      series and volume from the insert, writer(s) in *authors*, interior artist
      in *illustrator*, one hardcover printing, one owned copy linked to it.
      No cover yet — the book page's *Search the web for a cover* button (~6¢)
      or a photo upload is the path; nothing automatic runs for a coverless
      manual row.
- [ ] ❓ **"Asunda" is the UNIVERSE these six share** (every product page says
      *"set in the Asunda universe"*), and it is not in
      `catalog-platform/data/universes.json`. A universe cannot be created from
      a script; it is the *"+ Add a verse"* request on
      <https://heygabi.ai/universes/> → `/admin` approve → the CLI create. If
      you want it, file the request there; the six works' `universe` stays NULL
      until then.

## ☑ FIXED ON BOTH 2026-09-07 — OWNER ASK 02:48 Phoenix "347 has issues with copies editions" — ☐ owner eyeball of /work/347 and /work/445 outstanding

Work #347 = *Harry Potter and the Sorcerer's Stone*, https://library.heygabi.ai/work/347.
Owner's report, verbatim, sent while reviewing W15-LIB-REJ's Audio-tab change.
Read of the page at 02:49 Phoenix (`get_page_text`): the **Paperback** tab
lists **five** cards — three `OWNED` Paperbacks, one `MAY BE YOURS · Slipcase`,
and one `MAY BE YOURS` carrying "Volume of the slipcase set (set ISBN
9780439682589); no per-volume ISBN recorded".

**Diagnosis (D1 `library-catalog`, read-only, 02:50 Phoenix).** Work 347 has
**3 owned copies and 2 editions, and NO copy is linked to an edition**, so the
shelf draws every copy AND every edition as its own card:

| row | created | what it is |
|---|---|---|
| copy #266 | 2026-08-13 05:39 | bare owned paperback, no notes |
| copy #363 | 2026-08-18 05:13 | bare owned paperback — one of a **19-copy batch 05:10–05:17Z** (HP 1–7, Cursed Child, Riordan…) that added a 2nd/3rd copy to works that already had one: 347, 334 (now **4** owned), 446 (**3**), 445, 227 |
| copy #393 | 2026-08-18 14:45:58 | the slipcase volume — `notes` names the 5-book set 9780439682589 |
| edition #502 | 2026-08-14 | paperback ISBN `9780590353427`, `source manual`, no copy |
| edition #601 | 2026-08-18 14:45:58 | "Volume of the slipcase set…", **same second as copy #393**, no copy |

Two distinct defects, one of them systemic:

1. 🔴 **The 2026-08-18 slipcase job created the copy and the edition together
   and never set `copy.edition_id`.** Catalog-wide: **34 slipcase-volume
   editions, 0 linked.** This is NOT the "a person's call, one work at a time"
   case in the item below — the copy's own `notes` names the set, so linking
   the slipcase copy to the slipcase edition of the same work is evidence, not
   a guess. Mechanical sweep candidate (both instances; padhard probably 0).
2. ❓ **Duplicate-looking copies.** Whether #266 and #363 are two real
   paperbacks (plus the slipcase one = 3) or the 05:13Z batch double-counted
   is a fact about the shelf only the owner has. Same question on 334, 446,
   445, 227. And whether #266 IS the `9780590353427` printing (#502).

Wider number, for scale: **399 of 450 copies are unlinked** (43 linked), every
one of them on a work that has at least one edition.

- [x] name the defect with the row ids
- [x] ✅ **Fix 1 DONE 2026-09-07 03:25 Phoenix, owner-approved** ("1 yes but
      don't create duplicates, our current counts are correct so the slipcase
      edition should replace a generic one"). One `UPDATE copy SET edition_id`
      (`scratchpad/slipcase-link.sql`, guarded: `slipcase=1`, `edition_id IS
      NULL`, work has EXACTLY ONE slipcase edition). No rows created or
      deleted. **main: 36/36 slipcase editions now linked** (was 0/36 — the
      "34" above was `Volume of the slipcase%` only; `%slipcase%` is 36),
      owned copies 433 before and after. **padhard: 0 slipcase editions, 0
      rows** — the pair ran, nothing to link. Measured on /work/347 with
      `find` after: 5 cards → 4 (slipcase copy #393 now OWNED on edition
      #601; the "MAY BE YOURS · Slipcase" card is gone).
      Residual, informational: 5 copies carry `slipcase=1` but their work has
      NO slipcase edition (#242 ACOTAR, #322 Skyward, #330 Way of Kings, #368
      Lost Hero, #369 Hidden Oracle) — the 2026-08-18 slipcase job did not
      mint an edition for those. Left alone; not a card problem.
- [x] ✅ **Fix 2 DONE 2026-09-07 06:10 Phoenix, owner-answered in titles**
      (owner rule from this exchange, now global: *"always work with me in
      titles if I need to verify"* — questions about shelf data name the book
      and describe the copy, never row ids). Answers: **"Q2 yes"** — the
      2026-08-18 05:13Z batch copies are REAL second/third copies, keep them
      all (nothing deleted, counts unchanged). **"Yes it's scholastic"** — both
      loose *Sorcerer's Stone* paperbacks are the Scholastic 9780590353427
      printing → `scratchpad/hp1-scholastic.sql`, 2 copies linked to edition
      #502. **"Same for remaining potters too"** — every loose (non-slipcase,
      unlinked) owned copy of the other seven Potter works is that work's
      Scholastic paperback → `scratchpad/hp-rest-scholastic.sql`, **12 copies**
      linked (Goblet→#453, Cursed Child→#564, Deathly Hallows→#565,
      Half-Blood Prince→#566, Order of the Phoenix→#567, Azkaban→#568,
      Chamber→#569; the Spanish Goblet #650 and slipcase volumes #601–605 were
      never targets). **"One is hardcover"** — of the two loose *Deathly
      Hallows*, one is the 2007 Scholastic hardcover: edition #577
      (9780545010221, which the scan had recorded as paperback) corrected to
      `format='hardcover'` and copy #371 moved onto it →
      `scratchpad/hp7-hardcover.sql`. *"Order of the Phoenix maybe a slip
      case?"* — checked: it already has its slipcase copy linked to the boxed-set
      printing, so nothing to change. All `UPDATE`s guarded by
      `edition_id IS NULL AND slipcase=0 AND status='owned'`; no rows created
      or deleted. **Result on main: every owned Harry Potter copy (all 8 works)
      now has a printing; 0 loose.** **padhard: 0 Harry Potter copies at all**
      (measured 06:22 Phoenix on `library-catalog-2nd`) — the pair ran, nothing
      to link.
      ⚠️ **NOT verified:** nobody has re-eyeballed the cards since the sweep.
- [ ] owner re-eyeballs https://library.heygabi.ai/work/347 (should be 2
      OWNED Scholastic paperbacks + 1 OWNED slipcase volume, no "MAY BE YOURS")
      and https://library.heygabi.ai/work/445 (one paperback, one hardcover,
      one slipcase)

## ☑ BUILT + MIGRATED + DEPLOYED TO BOTH 2026-09-06 — the two STANDING AUDITS became routes + a daily cron — ☐ 3 things NOT yet verified (agent W6-CRON-LIBRARY)

Owner ask 2026-09-05, verbatim: *"then do the scripts you think are the best for
routes"*. The ranked list is
[`catalog-platform/docs/info/scripts-inventory-2026-09-05.md`](../../../catalog-platform/docs/info/scripts-inventory-2026-09-05.md)
§7; this section is **#5** and the newly-added **#6** of it. ⚠️ The brief said
"#4 and #5" — off by one: #4 was `estate-probes`, already built, and the series
alarm was not in §7 at all (it sat in §3.1). It was added there with this work.

| §7 # | Script | Now also |
|---|---|---|
| #5 | `scripts/check-cover-health.mjs` | `apps/worker/src/lib/cover-health-run.ts`, `detail.coverHealth` on `/api/health` |
| #6 | `scripts/audit-series-aggregates.mjs` | `apps/worker/src/lib/series-aggregates-run.ts`, `detail.seriesAggregates` |

⚠️ **BOTH SCRIPTS STAY. Neither is retired, and neither should be.** For the
cover audit the SCRIPT is the more capable instrument — it has **no per-tick
cap**, while the cron probes a rotating 250-URL window a night. The series alarm
stays as the *attended* form you run at the end of a scanning session instead of
waiting for 02:47. What they no longer do is keep their own copy of a rule: both
now import from `packages/core/src/audits.ts`, and
`packages/core/test/audits.test.ts` keeps their pre-conversion logic **verbatim
as an oracle** and compares the printed BYTES.

⚠️ `check-cover-health.mjs` runs under **tsx** now — use
`npm run check:cover-health`, not `node scripts/...`.

🔴 **Neither audit writes anything, to any catalog table, ever.** A finding is a
QUESTION for a person. This file's own padhard 356 *Evocation* row is the reason
in one line: *a dead URL may be an outage, and blanking it loses where the cover
came from*.

**Shipped, measured 2026-09-06:** migration `0480_audit_run.sql` applied to
**both** instances · one shared cron `"47 9 * * *"` on **both** `[triggers]`
blocks · admin `POST/GET /api/admin/audits/{cover-health,series-aggregates}`
· additive `/api/health` keys, nothing removed · 2,697 → **2,816 tests**, typecheck
green · deployed to both instances.

**The shared rules run against PRODUCTION on both instances** (the scripts,
`--remote` / `--remote --friend`, read-only):

| | main | padhard |
|---|---|---|
| cover health | **411 covers, 0 broken** | **642 covers, 8 reported — 🔴 7 of the 8 were FINE** |
| series aggregates | 151 series names, 28 works with 2+ editions, **3 flagged** | 309 / 4 / **0 flagged** — ⚠️ first measurement ever |

🔴 **The padhard cover run is the case the `unreachable`/`broken` split was
built for, and it fired on day one.** Seven of the eight were `fetch failed`
against `pub-….r2.dev` — her `COVERS_BASE_URL`, which `wrangler.toml` already
records as **rate-limited**, serving 3–4 MB covers. Re-probed by hand minutes
later, **three of three answered 200 / `image/jpeg` / 3.4–4.2 MB**. Only the
eighth — **356 *Evocation*** — was a real **HTTP 503**, confirming this file's
own long-standing row for the third time. A merged count would have published
*"8 broken covers on padhard"*. Recorded as **KI-16** with its removal
condition (attach a custom domain to `library-2nd-covers`; the change is one
line).

⚠️ The three on main are **#263 Dungeon Crawler Carl**, **#333 The Maze
Runner** and **#341 He Who Fights with Monsters** — all three look like the
LEGITIMATE case (a volume 1 genuinely titled with its series name, owned in
more than one printing), which is exactly the *question, not defect* the
alarm exists to raise. Nothing was changed and nothing may be: a person
decides.

**Facts:** [`info/audit-routes.md`](info/audit-routes.md) (the why) ·
[`access/audits.md`](access/audits.md) (the how, incl. 🔴 the rollback — delete
the cron string from both blocks).

### ☐ What is NOT verified — three things, and how to close each

1. 🔴 **NO CRON TICK HAS BEEN OBSERVED.** The first fires at **09:47 UTC**. The
   trigger is CLAIMED until an `audit_run` row exists with `trigger = 'cron'` on
   **each** instance — the same rule the details and audiobook crons carry, and
   it is not a formality: `wrangler deploy` happily reports triggers that never
   fire. Close it the morning after:

   ```bash
   curl -s https://library.heygabi.ai/api/health | grep -o '"coverHealth":{[^}]*}'
   curl -s https://padhard.heygabi.ai/api/health | grep -o '"coverHealth":{[^}]*}'
   ```

   A `lastRunAt` near `09:47` with `"trigger":"cron"` is the proof.
2. ☐ **The admin routes have not been exercised SIGNED IN.** ✅ The 401 half
   IS measured — a bearer-less `GET`/`POST` answers **401 on both hosts**, so
   the routes are mounted and `requireAuth` is in front of them. What is
   unmeasured is an authenticated call; the 403 wording, the four refusal
   causes and the response bodies are pinned by
   `apps/worker/src/routes/audits.test.ts`, not by a live one. —
   [`access/audits.md`](access/audits.md) §2 has the curl and the bearer.
3. ☐ **No cover URL has been probed from a Worker.** Every test stubs `fetch`.
   Same code as the script, different egress — so the first real tick is also
   the first evidence that a Worker can reach the cover origins at all.

### ⚠️ The first tick may look alarming on padhard, and probably is not

Her rows are the ones the script could not audit **at all** until 2026-08-22
(`--friend` switched the fetch base and not the database), and she had **40
blank covers** on 2026-08-23. So the first `findings` there is likely a real
backlog rather than a regression — and 🔴 **`unreachable` is not `broken`**:
re-run before touching a single URL.

---

## ☐ OWNER ASKS 2026-09-05 16:37 Phoenix — the THREE remainders (agent W6-LIBDATA)

Owner, verbatim: *"We need to fix all the series that have warnings too, list
those and let's fix them. Also do another audiobook sweep. I added battle mage
farmer and it didn't associate the audiobook right away."*

✅ **The sweep, *Battle Mage Farmer* and the four padhard series names are DONE
and moved WHOLE to [`DONE.md`](DONE.md)** (2026-09-05, commits `73c96a5`,
`d5f421a`, `e441202`, `dacce6a`; deployed to both instances). Three things
were deliberately NOT done, each because it is somebody else's decision or
another repo. **Do not re-derive them from the screenshot — the six rows below
were read from the index's own `series_pending` table.**

⚠️ **The gotcha the sweep item existed for, kept here because it recurs:** the
audiobook sweep is a SCRIPT reading `audiobook_catalog/site/catalog.csv` off
disk (header of `scripts/backfill-audiobook-holdings.mjs`), not a route — a book
added in the UI gains its audio chip only when somebody runs the sweep. That is
why "right away" never happens today, and item 3 below is the standing fix.

1. ✅ **The six `series_pending` rows — RESOLVED by the owner 2026-09-05 18:07–18:09
   Phoenix, moved WHOLE to [`DONE.md`](DONE.md).** Measured in the index D1 after
   his clicks: all six `merged`; ⚠️ he kept **"The Skyward Series"** (`skyward-series`,
   13 entries) as the survivor, NOT the plain form the table recommended — item 2
   below must map TO the decorated form for skyward.
2. ✅ **The two CROSS-CATALOG folds have their `catalog-platform/data/series-canon.json`
   entries — DONE 2026-09-05 21:5x Phoenix, moved WHOLE to [`DONE.md`](DONE.md).**
   `catalog-platform` `91c88b8`; the audiobook repo's sync ran and committed.
   ⚠️ One claim in the moved item was wrong and is corrected in the `DONE.md`
   entry: only **padhard** holds `"Emily Wilde"` — the main instance holds no
   Emily Wilde row at all.
3. ☐ **Consider a scheduled audiobook sweep** (Task Scheduler beside the other
   pipelines) so it stops being a manual step; log the decision in
   [`info/decisions.md`](info/decisions.md). ⚠️ Note `audiobook_catalog`'s
   `sync_to_drive.py` STEP 11 already runs this repo's backfill twice per cycle
   (main then `--friend`) — so the honest question is not "schedule it?" but
   "why did STEP 11 not cover the book he added?", and that is measured before
   anything is built.

   ✅ **ANSWERED 2026-09-05, and the answer is a ROUTE rather than a schedule.**
   The design is
   [`catalog-platform/docs/info/audiobook-association-route.md`](../../../catalog-platform/docs/info/audiobook-association-route.md):
   STEP 11 fires when the AUDIOBOOK catalog changes, the owner changed the
   LIBRARY, and nothing on the library side has a trigger at all — so a shorter
   cron would rebuild the same complaint at a shorter interval.

   ⚠️ **PHASE 0 (design §9 steps 1–5) IS LANDED** — commits `965d226`,
   `e307bc3`, `bb7af18`, `e2f4aee`, `8f38125`; written up in
   [`info/series-formats-and-audiobooks.md` §4.11](info/series-formats-and-audiobooks.md).
   The sweep's decisions moved to `packages/core/src/audiobook-sweep.ts` and the
   script became a thin caller, proven by **byte-identical `--remote` dry runs on
   both instances**.

   ✅ ~~☐ **Steps 6–14 remain** — migration 0470, the D1 writer, the run wrapper
   with §6.2's three guards, the admin routes, the `/api/health` line, the second
   cron string on BOTH `[triggers]` blocks, the on-add hook and the shadow flag.
   **Nothing is deployed and no route exists yet**, so a book added today still
   waits for STEP 11.~~ **STEPS 6–14 ARE BUILT, MIGRATED AND DEPLOYED TO BOTH
   INSTANCES — 2026-09-06, agent W6-AUDIO-B.** Commits `3d2d62e` (migration
   0470) · `9ba4beb` (the D1 writer, and ONE statement rendering shared with the
   script) · `a37153b` (the run wrapper + four guards) · `ce281a9` (the admin
   verbs) · `42a0024` (`/api/health`) · `b378a27` (the second cron, both
   `[triggers]` blocks) · `1d4a80e` (the on-add hook) · `235010f` (shadow, both
   `[vars]` blocks). Written up in
   [`info/series-formats-and-audiobooks.md` §4.12](info/series-formats-and-audiobooks.md);
   **operating it is [`access/audiobook-sweep.md`](access/audiobook-sweep.md)**.

   🔴 **THIS ITEM STAYS OPEN, and stays open until the sweep ENFORCES.**
   Everything shipped in **SHADOW**: the cron and the on-add hook compute the
   whole plan and **write nothing**, and STEP 11 of the audiobook pipeline is
   still doing all the writing. **So a book added today STILL waits for STEP 11
   — the owner's original complaint is not closed yet**, and nothing moves to
   [`DONE.md`](DONE.md) before it is.

   ☐ **READY TO REPLACE STEP 11 — built 2026-12-01 on `feat/sweep-enforce-ready`,
   not merged, not deployed.** Full ticks and the on-add hook always plan (no
   conditional GET), seven guards with three admin overrides, the snapshot only
   after a successful full run, `AUDIOBOOK_SERIES_MODE` for the series half (so the
   flip below no longer starts it), `fullTick` on `/api/health`. Why, the flip and
   the rollback:
   [`info/series-formats-and-audiobooks.md` §4.14](info/series-formats-and-audiobooks.md).
   Left: merge and `deploy:both` in shadow, read one shadow tick on both, then the
   owner's flip.

   ☐ **THE GATE, and it is a number:** flip `AUDIOBOOK_SWEEP_MODE` to
   `"enforce"` in BOTH `[vars]` blocks **after ≥42 shadow ticks (a week at
   four-hourly) with ZERO divergences** between the route's recorded plan and
   `npm run backfill:audiobooks -- --remote` on the same CSV — the STEP 11
   comparison.

   🔴 **THE GATE NOW COVERS TWO HALVES — 2026-09-05, agent W8-SERIES-VOL.**
   The same tick also plans `series_volume`/`series_check` (platform inventory
   §7 row #2), under the **same** `AUDIOBOOK_SWEEP_MODE` — there is deliberately
   no second switch, so **one flip enforces both** and evidence for one half is
   NOT evidence for the other. The gate is therefore zero divergences on BOTH
   comparisons: `backfill:audiobooks` (runbook §4) **and**
   `backfill:series-volumes` (runbook §4a). ⚠️ Subtract the script's Open
   Library lines before comparing the second one — rung 2 is script-only and its
   count wobbles between runs because it is a live third-party fetch.

   Commits `e1e5755` (the shared planner + one rendering) · `8cbdc40` (the
   script becomes a thin caller) · `b2c9931` (the cron half + the health key).
   Deployed to both 2026-09-05: **MAIN `6ed4a22b`, friend `c57c5173`**
   (rollback ids `eadd16b6` / `0408aa25`). Written up in
   [`info/series-formats-and-audiobooks.md` §4.13](info/series-formats-and-audiobooks.md).
   **Measured on both instances, script and route identical:** MAIN 139 series /
   32 known / 107 not_found / 329 statements / 69 new; padhard 313 / 44 / 269 /
   453 / 140. 🔴 **padhard's `series_volume` is EMPTY (0 rows, 0 checks)** —
   nobody was running that script on her instance, which is the size of what
   enforcing this half would land. `npm test` 2,891 pass / 0 fail. ⚠️ A divergence is almost certainly the design's §2.4
   series-canon skew (the route's canon is as fresh as the last DEPLOY, the
   script's as fresh as the last `git pull` of catalog-platform, and the ROUTE
   is the stale side); diagnose it, never wave it through. **Rollback at any
   point is one word: mode `off`.** Its own commit, never a side effect of an
   unrelated deploy.

   **Measured 2026-09-06** — migration 0470 applied to `library-catalog` AND
   `library-catalog-2nd`; deployed (MAIN version `b547095d`, friend `9b2b64d2`);
   both hosts answer `detail.audiobookSweep.mode = "shadow"` with `editionsLive`
   127/123 and `rungsLive` 190/140; and the **phase-1 gate passed on both** —
   the planner over the ROUTE's inputs (the published URL + the build-generated
   canon) produced a plan **byte-identical** to the SCRIPT's (the disk CSV + the
   live cross-repo canon): MAIN 127 edition upserts / 190 rungs / 0 stales / 122
   matched; padhard 123 / 140 / 0 / 119. The live CSV and the on-disk CSV both
   parse to **1089 rows** and the two row arrays are deep-identical.

   ✅ ~~⚠️ **NOT verified … no `audiobook_sweep_run` row exists on either
   instance yet.**~~ 🔴 **CORRECTED 2026-09-05 — THE CRON HAS FIRED.** Measured
   05:07 UTC on both `/api/health`: MAIN `lastRunAt 2026-09-06 04:23:18`,
   padhard `04:23:12`, both `trigger: cron`, `state: shadow`, `snapshotRows`
   1089, `snapshotAgeHours` 0.7. The four-hourly tick is real, it is landing
   rows, and the ≥42-tick clock is running on both.

   ⚠️ **What is STILL not verified:** the on-add hook has not been seen to fire;
   the admin route has never been called with a real bearer (it answers **401**
   unauthenticated on both — measured, and as far as an agent may go); and **no
   run row carrying the new `seriesVolumes` sub-object exists yet**, because
   every row today predates the deploy pair. `/api/health` therefore reads
   `seriesVolumes.lastRun: null` on both, which is the *"never got that far"*
   silence rather than a fault. ~~**The first tick after `08:23` UTC is what fills
   it — read the run rows then**~~ 🔴 **THAT PREDICTION IS MEASURED FALSE — see
   the flip-refused block below. The `08:23` and `12:23` ticks both 304'd and
   filled nothing, and they were always going to.** (§5 of the runbook):

   ```
   npx wrangler d1 execute library-catalog --remote --config apps/worker/wrangler.toml \
     --command "SELECT id, trigger, started_at, finished_at, state, detail_json
                  FROM audiobook_sweep_run ORDER BY id DESC LIMIT 5"
   ```

   ☐ **OWNER, if you want to see it now** rather than waiting for the clock —
   with an owner Firebase ID token from a signed-in browser (devtools → Network
   → any `/api/` call → the `Authorization` header):

   ```
   curl -s -X POST https://library.heygabi.ai/api/admin/audiobooks/sweep \
     -H "Authorization: Bearer <ID_TOKEN>" \
     -H "content-type: application/json" -d "{\"dryRun\":true}"
   ```

   It writes nothing in any mode, and returns the plan plus a `says` sentence.
   Read it back either way at <https://library.heygabi.ai/api/health> and
   <https://padhard.heygabi.ai/api/health> → `detail.audiobookSweep`.

   ⚠️ **Corrected 2026-09-06 (W10-LIB-FLIP): that curl will NOT show you a plan
   today.** The admin `POST` runs the same `runAudiobookSweep`, which sends
   `If-None-Match` from the stored snapshot, and the origin is currently
   answering **304**. It will come back `state: "skipped"`, `detail:
   "unchanged"`, `plan: null` — the same as the last two crons. It is not
   broken; there is nothing new to plan. See the block below.

   ✅ **FIXED the same day (W10-SWEEP-EVIDENCE, `c19fbbf`) — add `"force":true`
   and it always returns a plan.** THIS is the curl to use:

   ```
   curl -s -X POST https://library.heygabi.ai/api/admin/audiobooks/sweep \
     -H "Authorization: Bearer <ID_TOKEN>" \
     -H "content-type: application/json" -d "{\"dryRun\":true,\"force\":true}"
   ```

   `force` skips `If-None-Match` and costs one 1.4 MB GET; `dryRun` still writes
   nothing. ⚠️ They are **independent** — `{"force":true}` on its own in
   `enforce` mode is a REAL sweep, not a rehearsal.

### 🔴 THE FLIP TO `enforce` WAS REFUSED 2026-09-06 — the gate is not 3 shadow ticks from met, it is ~0 (agent W10-LIB-FLIP)

The owner approved the flip on 2026-09-06 on the understanding that the shadow
evidence was in. 🔴 **It is not, and the shortfall is not a matter of degree.**
Measured that day, ~14:20 UTC, by reading `audiobook_sweep_run` on **both**
production databases rather than by reading this file:

| | MAIN `library-catalog` | padhard `library-catalog-2nd` |
|---|---|---|
| run rows, **ever** | **3** | **3** |
| of those, ticks that computed a plan | **1** (id 1, `04:23:18`) | **1** (id 1, `04:23:12`) |
| ticks carrying a `seriesVolumes` object | 🔴 **0** | 🔴 **0** |
| id 2 (`08:23`) and id 3 (`12:23`) | `skipped` / `unchanged` | `skipped` / `unchanged` |

**The gate is *"≥42 shadow ticks with ZERO divergences on BOTH halves"*
([`access/audiobook-sweep.md`](access/audiobook-sweep.md) §6). The achieved
count is 1 tick on the holdings half and 0 on the series-volume half.** The
"42" in circulation is the gate's *requirement*, never a reading.

**Three separate things are wrong with treating today's state as evidence:**

1. 🔴 **A `304` short-circuits the WHOLE tick, series volumes included.**
   `apps/worker/src/lib/audiobook-sweep-run.ts:430-442` returns
   `skipped`/`unchanged` **before** the body is parsed, before the D1 read, and
   ~75 lines before the series-volume block at `:515-536`. So
   `seriesVolumes.lastRun: null` on `/api/health` does not mean *"the sub-step
   ran and found nothing"* — it means **the last tick was a 304**, and the
   sub-step has never executed in production at all. ⚠️ `/api/health` reads only
   the **latest** run row (`routes/health.ts:108-121`), so one 304 hides every
   earlier plan.
2. 🔴 **The one plan-bearing tick predates the series-volume code.** Row id 1's
   `detail_json` has **no `seriesVolumes` key whatsoever** — not `null`, absent
   — because it ran on the bundle from before the W8-SERIES-VOL deploy pair
   (`docs/deploys.log`, `2026-09-06T05:06Z`). Rows 2 and 3 carry
   `"seriesVolumes":null` explicitly, which is how you can tell the bundles
   apart in the data. It also recorded `seriesCanonEntries: 6`; both hosts now
   report **10**, so even the holdings half's single data point was produced by
   a planner whose canon has since changed — §2.4's skew, in the evidence
   itself.
3. ⚠️ **The evidence rate is half what the schedule assumed.** Only a **200**
   tick computes anything, the sibling CSV changes ≈3×/day, and the etag
   (`"4d4d09ade4b45fb1baa48ab7880b7a34"`, 1089 rows) has been identical across
   `04:23`, `08:23` and `12:23`. So *"42 ticks = a week at four-hourly"* is
   wrong as a schedule: at ~3 plan-bearing ticks a day it is **~14 days**, and
   `snapshotAgeHours` was already **10** at 14:21 UTC.
   🔴 **CORRECTED 2026-09-07 (W16-LIB-SNAP): "≈3×/day" was never measured and is
   false — it is 0.73 publishes/day**, median gap **14.8 h**, p90 **69.3 h**, max
   **299 h**, over 52.3 days of `audiobook_catalog`'s git history for
   `site/catalog.csv` (38 byte-changing commits). This makes the point ABOVE
   worse, not better, and it is the same false premise that put *"expect
   `snapshotAgeHours` under ~8"* into the runbook — see
   [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md) **KI-19**. ✅ It is inert for the
   schedule, because shadow now fetches unconditionally and all six daily ticks
   count. ⚠️ And that etag is STILL `"4d4d09ade4b45fb1baa48ab7880b7a34"` /
   1089 rows, re-read live at **2026-09-07 18:03 UTC** — unchanged for 37.7 h,
   which is a quiet sibling pipeline and not a stopped sweep (`lastRunAt
   2026-09-07 16:23:15` and `cronPlanTicks 8` on **both** hosts, zero missed).

**Where the numbers everyone is quoting actually come from — they are the
SCRIPT's, not the route's.** *"padhard would gain 140 volumes / 313 checks"* is
`npm run backfill:series-volumes -- --remote --friend`, measured 2026-09-05 and
recorded in [`access/audiobook-sweep.md`](access/audiobook-sweep.md) §4a. The
route half of that comparison was produced by running the planner over the
route's inputs **in a local harness**, not by a live tick. 🔴 **The gate is a
comparison of two sides and only one side has ever been measured in
production.**

**What enforcing would actually write, and why the padhard half is the risk:**

| | MAIN | padhard |
|---|---|---|
| holdings (`applyAudiobookSweepPlan`, `:578`) | 127 edition upserts, 190 rungs, **0 stales** | 123, 140, **0 stales** |
| series volumes (`applySeriesVolumePlan`, `:585`) | 329 statements (190 volume + 139 check) | **453** (140 volume + 313 check) |
| what those tables hold today | 159 volumes / 84 checked | 🔴 **0 / 0 — never written by anything** |

So on padhard the first enforcing tick is a **cold fill of two empty tables from
a plan that has never once been computed by the Worker that would write it.**

☐ **What would produce the evidence — in order of cost:**

1. **Wait for the CSV to change** and read the run rows. Free, correct, and the
   only option that needs no decision. ⚠️ Only 200-ticks count toward 42.
2. **Blank the stored etag** so the next tick fetches unconditionally
   (`audiobook_snapshot`, migration `0470_audiobook_sweep_state.sql:39`). One
   forced 200-tick per blanking, and it is safe — the snapshot is rewritten
   *after* the guards (`:540`) and the drift baseline is `row_count`, which is
   untouched. But it is a **production write to a state table** and it is not
   the owner's ask; nobody should do it without saying so first.
3. **Give the admin route a `force` flag** that skips `If-None-Match`. A code
   change, but it is the instrument the gate actually needs — `dryRun` was built
   to be *"the ONLY way to answer the phase-1 gate"*
   (`routes/audiobook-sweep.ts:11-18`) and today it cannot, because it 304s like
   everything else. ⚠️ This is the honest fix and it should probably be built
   before the next flip attempt.

🔴 **Nothing was flipped, nothing was deployed, no data changed.** Both
instances remain `AUDIOBOOK_SWEEP_MODE = "shadow"` (`apps/worker/wrangler.toml`
`:383` and `:704`). **Rollback confirmed for whenever the flip does happen:**
set both lines to `"off"` in one commit and `npm run deploy:both` — it takes
effect on the next tick, needs no migration, and un-does nothing already
written, because the sweep is idempotent and STEP 11 keeps running regardless
([`access/audiobook-sweep.md`](access/audiobook-sweep.md) §6).

### ✅ 2026-09-06 — the gate is now MEASURABLE, and it is on `/api/health` (agent W10-SWEEP-EVIDENCE)

Commit **`c19fbbf`**. Option 3 above was built, plus the two things that made it
worth building. ⚠️ Option 2 (blanking the etag) should now **never** be done —
there is a flag that gets the same result without a production write.

| | |
|---|---|
| **Shadow fetches unconditionally** | a full-scope `shadow` tick sends no `If-None-Match`, so it cannot be `304`'d and always computes **both** halves. `enforce`/`off` keep the conditional GET and the short-circuit — nothing changed there really does mean nothing to write. The on-add hook keeps it too: a scoped run plans no series volumes (guard 3), so 1.4 MB per book added would buy no evidence |
| **`force` on the admin route** | `{"dryRun":true,"force":true}` always returns a plan. Parsed as strictly as `dryRun`, and independent of it |
| **`audiobookSweep.gate` on `/api/health`** | `required` · `planTicks` · `seriesVolumeTicks` · `cronPlanTicks` · `divergences` |

🔴 **Why a stored-snapshot replay was NOT the fix:** there is nothing to replay.
Migration 0470 caches an `etag`, a `fetched_at` and a `row_count` — *"neither
table is a cache of the CSV"*, in its own words — so there are no rows in the
database to plan over. An unconditional fetch is the smallest honest way to get
a plan out of a quiet input. A tick that re-fetches an unchanged body records
`detail: "shadow — nothing written (unchanged-replayed)"` and does **not**
re-stamp the snapshot, so `snapshotAgeHours` keeps meaning *"how old is our
picture"* instead of pegging at zero forever.

☐ **THE FLIP, restated as a reading anybody can take:**

```
curl -s "https://library.heygabi.ai/api/health?cb=$RANDOM" | jq .detail.audiobookSweep.gate
curl -s "https://padhard.heygabi.ai/api/health?cb=$RANDOM" | jq .detail.audiobookSweep.gate
```

Flip when **BOTH** hosts read **`cronPlanTicks ≥ 42` and
`seriesVolumeTicks ≥ 42`**, and the §4/§4a script-vs-route comparison has been
run by a person. ⚠️ Count `cronPlanTicks`, not `planTicks`: the second includes
admin `force`d runs, and forty of those in an afternoon are forty readings of one
CSV. ⚠️ **`divergences` is `null` and always will be — `null` means NOT
MEASURED, never zero.** The Worker has never seen the script's side of that
comparison and cannot.

**Earliest enforce date: `2026-09-13`.** The clock starts at the first cron tick
after the deploy pair — `2026-09-06 16:23` UTC — and tick 42 lands
`2026-09-13 12:23` UTC (41 × 4 h). That is a floor, not a booking: a failed
guard or an origin `502` pushes it later, and the parity comparison still has to
be done.

⚠️ **STILL NOT verified, and it needs the owner:** the `force`d dry run has never
been called against production, because it needs an owner Firebase bearer token
and an agent may not have one. **That first call is what finally measures the
ROUTE side of the §4/§4a parity comparison** — every figure in this item today is
the SCRIPT's, with the route side produced by a local harness.

## ☑ BUILT 2026-09-05 — "Request a catalog" phase 5, the sealed-key ladder is IN step 10 (agent S2) — ☐ owner runs it for real once

Commit **`acb4c44`**. Step 10 now tries the two sealed envelopes BEFORE the
owner's own key, through `catalog-platform/scripts/lib/catalog-seal.mjs`'s
`injectSealedKey`; the header paragraph saying *"`reader_key_set` therefore
stays 0"* is gone, because it is no longer true. `markLiveUpdate()` is extracted
so the custody booleans are testable — a **reader**-keyed catalog now writes
**neither** boolean (the route owns `reader_key_set`; claiming `owner_key_set`
would be a lie about whose money it spends). Runbook rewritten:
[`access/provision-catalog.md`](access/provision-catalog.md) → "The Anthropic
key — three sources".

**MEASURED:** `npm test` **2418 → 2428 pass / 0 fail**; `--dry --request 1`
against the live D1 still refuses correctly (already live, exit 2); a
`--dry --fixture` run printing both envelope candidates BY KEY NAME against the
real bucket, both absent, falling through to the standing-decision line.

🔴 **The bug the rehearsal caught, and why `--dry` earns its keep:** the first
version reported **both** envelopes PRESENT against a bucket holding neither —
wrangler 4.123.0 answers a missing object with exit 127, *"The specified key
does not exist."* on stderr **and a single newline on stdout**, and the inherited
Windows teardown tolerance read any stdout as a hit. Fixed in
`catalog-platform` `e63ccbe`, with both real stderr strings pinned as fixtures.

🔴 **NOT verified:** no envelope has ever been decrypted from R2, because nothing
has been sealed by a real browser yet. Rows 1 and 2 of the ladder are proven only
by a Node-to-Node round trip with a throwaway keypair, in `catalog-platform`'s
suite. ⚠️ The private key that opens them lives on the owner's machine only —
`catalog-platform/docs/access/keys/catalog-provisioning.private.jwk`, custody row
in that repo's `docs/access/RECOVERY.md` §11.3.

☐ Still the owner's step, and unchanged by this: **run it for real once.**
The command, from `catalog-platform`:
`npm run provision:catalog -- --request <id> --dry` then the same without
`--dry`. Runbook: [`access/provision-catalog.md`](access/provision-catalog.md)
→ "The Anthropic key — three sources".

## ☑ BUILT 2026-09-05 — "Request a catalog" phase 7, the owner-run BOOKS provisioner — ☐ owner runs it for real (UNEXERCISED)

Design of record: `catalog-platform/docs/info/request-a-catalog-design.md` §7.4
and §10 phase 7. Runbook: [`access/provision-catalog.md`](access/provision-catalog.md).
Built by agent `D-provision`, one of five parallel dispatches on the owner's
*"Time to build that"* (2026-09-05 06:26 Phoenix).

✅ **Landed, commit `b84b39f`:** `scripts/provision-catalog.mjs` (+ the
`provision:catalog` npm script, + `scripts/test/provision-catalog.test.mjs`, 68
cases). `--request <id> [--dry] [--resume]`, twelve steps, each idempotent and
re-checkable, with the two 🔴 MANUAL checkpoints as PAUSES that print a
copy-pasteable runbook.

🔴 **NOT verified, and it is the whole of what is left: no real instance has ever
been provisioned.** Nothing has run past `--dry`. Every AUTO step is written and
unexercised; the first real run is the test. **That run is the OWNER'S** — it
creates a D1, a bucket, a hostname, secrets and a deploy, and no agent may make
infrastructure.

**What WAS measured 2026-09-05:** `npm test` **2418 pass / 0 fail**; a
`--dry --fixture` run printing all twelve steps and both pauses, leaving
`git status` untouched and grepping clean of anything secret-shaped; the live
Firebase authorised-domain read (13 domains, the fixture's host correctly
absent); and **`--dry` against all three REAL rows** in the live `estate_auth`
D1 (migration 0018 applied that morning, then back-seeded) — #1 `library` and
#2 `padhard` refused as *"already live at https://…"* with the host read back
correctly from the row (**exit 2**), #3 `boardgames` refused as a GAMES request
pointing at design §8 (**exit 2**), a nonexistent id refused at **exit 1**. The
D1 read path, the column mapping and every refusal are therefore exercised
against production data.

☐ **The first real run, when a request exists**, in this order:

1. a member files one at <https://heygabi.ai> and the owner accepts it on
   <https://heygabi.ai/admin/>;
2. `npm run provision:catalog -- --request <id> --dry` — read the plan;
3. the same without `--dry`. It stops at the R2 console step, then at PAUSE #1
   (Firebase authorised domain) and PAUSE #2 (auth-worker `CONSUMER_APPS` +
   `vis_` migration + deploy); each is resumed with `--resume`;
4. commit `docs/deploys.log` afterwards, and **tail one real sign-in** for
   `"src":"seen"` — the only proof the paired token is right.

☑ ~~**One decision for the owner — the ENV NAME convention.**~~ **ANSWERED
2026-09-05 08:35 Phoenix — the owner said "A", the split as built.**

⚠️ **Corrected 2026-09-05 (AUD-library):** this line still read as an OPEN
decision. Measured: commit `01c8bbe` in THIS repo ("OWNER DECISION: instance
naming is (a), the split as built — recorded in design §7.1, TODO item moved
whole to DONE; provisioner header updated") landed at 09:06 Phoenix today and
touched `scripts/provision-catalog.mjs`. Its message quotes him: *"A name
follows the requested subdomain only if it is cheap to rename (env / Worker);
D1, R2, the games covers hostname and the estate app id stay ordinal; the
hostname is the only identity-bearing name. Both provisioners already
implemented this, so no code path changed."* The item was moved to DONE in
`catalog-platform` and the copy here was never cut — one ask, two homes, and
the one people read first said it was still open. Original text kept below,
struck.

~~Design §7.1 makes
every permanent name identity-neutral (env `third`); the brief for this build
asked the env to follow the subdomain (`amber`). The script splits them — the
host and the env follow the person, the D1 / bucket / estate app id stay ORDINAL
because none of the three can ever be renamed — and `--instance third` gets the
doc's convention back in one flag. Worth settling BEFORE the first real run,
because the env name is baked into the `package.json` twins it writes.~~

☐ **Follow-ups the script deliberately does NOT take**, each printed at the end
of every run: `PEERS` ships `[]` (a peer entry reads another household's
holdings — access-INCREASING, the owner's explicit call, and it needs a redeploy
of every existing instance); `BILLING_POLICY` ships `"off"` while the new
instance's hourly sweep spends the **OWNER'S** `ANTHROPIC_API_KEY` (standing
decision 2026-09-05, design §6.4 row 3); `COVERS_BASE_URL` is the rate-limited
r2.dev tier, and a bucket custom domain needs a third covers hostname because
`covers.` and `bookcovers.` are taken.

☐ **Games are refused** (exit 2, pointing at design §8) and stay refused until
`Board_Game_Catalog` grows the second-instance machinery — that is phase 8, in
another repo.


## ☑ BUILT + DEPLOYED TO BOTH 2026-09-03 — SHELF round 3: "still 3 lists" → ONE list per format tab, the iconed edition cards only, copy facts as chips on them (owner ask 2026-09-03 17:21 Phoenix) — ☐ owner review

Lands on BOTH instances through the shared components (global rule
2026-09-03: one codebase, deploy PAIR). Review page: <https://library.heygabi.ai/work/263>.

Owner, 17:21, after reviewing /work/263 with round 2 (`0d794f0`, deployed
15:58) live, with a screenshot of the Hardcover tab, verbatim:

> "Closer but still 3 list, the book icons below should be all that remains.
> Add the hard cover, sprayed edges lent out tabs to the iconed ones below"

What he was looking at: the Hardcover tab held (1) the tab header line,
(2) the three copy lines *"Hardcover — Sprayed edges"* / *"Hardcover"* /
*"Hardcover — Lent out (…)"*, and (3) the three MAY BE YOURS edition cards
with the book icon (*"V1 Limited Edition hardcover"*, *"V1 Limited Edition
Standard hardcover"*, *"Standard Hardcover"*). Three lists; he wants one.

**Read as:**

- Under a format tab there is exactly ONE list: the **iconed edition cards**.
  The copy-line list (round 2's `looseRows`/tab rows as separate text lines)
  goes away.
- What made each copy distinct (round 2's line facts — *Sprayed edges*,
  *Signed*, *Lent out (to whom)*, condition, location…) moves ONTO the card
  as **chips**, the same visual the format/kind badges already use. "Add the
  … tabs to the iconed ones" = his word for those chips/badges.
- A copy LINKED to an edition decorates that edition's card. A copy with no
  edition (all three on /work/263 today — see the DATA section below) still
  has to render as an iconed card, titled by its format word, with its chips.
  The MAY BE YOURS candidates stay as cards with the pill; the two kinds of
  card must not read as two lists — same component, same row.
- A fact printed once, still: what every copy under the tab shares stays on
  the tab header (round 1/2 derivation); the chips carry only the differences.
  "On the shelf" / "Not signed" are never printed (settled in round 2).

**Where it lives:** `apps/web/src/lib/shelf-view.ts` (`deriveShelfView`,
tabs/looseRows) and `apps/web/src/components/OnYourShelf.tsx` (tab panels;
the MAY BE YOURS cards are rendered from the same component). Tests in
`apps/web/test/shelf-view.test.ts` (38 `edition_name` mentions — the
fixtures exist). Web-only build — Opus, ~150–250k together with the edition
note below.

☑ build → ☑ tests → ☑ deploy PAIR from a clean tree → ☐ owner review on
/work/263 (three hardcover copies → three cards, chips *Sprayed edges* /
*Lent out*) and a padhard work with two formats.

### ✅ BUILT 2026-09-03 — commit `e6ed1fd` — ✅ **DEPLOYED TO BOTH 17:57 Phoenix**

| Instance | tree | version id | bundle |
|---|---|---|---|
| MAIN | `83bde65` | `064ec342-8a6c-431b-9421-81f16ce8ca37` | `index-D8DRuBYK.js` |
| padhard (`env=friend`) | `a1dd409` | `7d27c891-28c9-402d-8ea4-60aa3d5b2e26` | `index-D8DRuBYK.js` |

**Seen live 17:59 Phoenix** (rendered DOM read, not a status code): the
Hardcover tab of <https://library.heygabi.ai/work/263> holds **six cards in
one list** — *Hardcover OWNED · Sprayed edges* / *Hardcover OWNED* /
*Hardcover OWNED · Lent out* / *V1 Limited Edition hardcover MAY BE YOURS* /
*V1 Limited Edition Standard hardcover MAY BE YOURS* / *Standard Hardcover
MAY BE YOURS*; no copy-line list; tabs *Hardcover · Audio*. Padhard
<https://padhard.heygabi.ai/work/433> renders one card *Allural OWNED*
on the same bundle. ⚠️ NOT verified: pixels (a DOM text read, no screenshot),
the tab keyboard, padhard /work/642's two tabs.

**What landed** — all of it in the DERIVATION again, so a test pins what the
shelf SAYS and the component chooses no words:

- **`ShelfTab.lines` and `ShelfTab.rows` are GONE**, replaced by one
  `ShelfTab.cards`; `ShelfView.looseRows` became `looseCards`. Removed rather
  than left behind a flag — two lists under one tab is what he rejected twice.
- **ONE CARD PER OWNED COPY**, not per row (the open question in the spec).
  A row holding two copies of one printing is **two cards**, because *"lent
  out"* is a fact about an OBJECT and each object needs somewhere to say it; the
  two cards hold the SAME row object, so the printing's identity, cover and meta
  line are still said in one place. Two chip groups on one card would put two
  answers under one heading and make the reader work out which chip is whose.
- **Chips** (his *"tabs"*) carry the copy's differences, in his round-2 order:
  the badges the tab header did not take (signed LAST of them), then a status
  that is not "on the shelf" as one phrase (*"Lent out to Sam"*), then the
  location, then **a condition that is not the plain `good`** — his own example
  dropped `good`, and the hover still says it either way. Only the status chip
  takes a colour (`.special-badge--status`).
- **An unlinked copy is a card titled by its FORMAT WORD** — all three on
  /work/263 today — and it is the SAME card as a *"May be yours"* candidate.
  ⚠️ The state pill is the difference; the dashed `bd-hold--available` ground
  was KEPT, because "an available card must never read as a holding" is a
  standing anti-fabrication rule and the pill alone is a thin guard.
- **`SignedChip` and its dashed *"Not signed"* pill are DELETED.** Round 2 had
  already stopped printing the negative anywhere a person could see; with every
  owned copy now a card whose chips are only what distinguishes it, a positive
  *"Signed"* is an ordinary badge chip and there was no reachable caller left.
  The record is still answered both ways on the card's hover.
- Untouched: the tab set and its order, the tab-header lift (*"Hardcover · all
  signed"*), MAY BE YOURS wording, the audio provenance sentence, ebook files,
  wishes (a wish is NOT exploded per copy — no object, nothing to chip).

**Measured at the commit:** `npm test` **2311 pass / 0 fail** (2297 before round
3; +2 for round 3's own cases, +10 with the edition note below); `npm run
typecheck` and `npm run build` clean. ⚠️ **Twelve pins were AMENDED rather than
added** — the SENTENCES did not change, only the shape they arrive in, so each
now reads the same words off `card.label` + `card.chips` (a `says()` helper
rebuilds round 2's line grammar so his written example still reads verbatim).

⚠️ ~~**NOT VERIFIED:** nothing seen on a live page — no deploy.~~ ⚠️ **Corrected
2026-09-05 (AUD-library): that sentence was written at the commit and never
updated after the deploy 25 minutes later — the table and the "Seen live 17:59"
paragraph above it say the opposite, in the same section.** Measured today:
both hosts serve the same bundle (`assets/index-BcUnvzMK.js`, two later deploy
pairs on top of this one) and `docs/deploys.log` carries the pair
`2026-09-04T00:57:26Z` MAIN `064ec342` / `00:57:49Z` friend `7d27c891`. What is
still true: The component
still has **no test** (no jsdom in this harness), so the chip markup, the tab
strip and the keyboard are unexercised; only the derivation is pinned.

☐ **OWNER REVIEW — the one thing left on this item.**
<https://library.heygabi.ai/work/263> — the
Hardcover tab should hold **six cards in one list**: three of his (*Hardcover*,
*Hardcover* + chip *Sprayed edges*, *Hardcover* + chip *Lent out*) and the three
*May be yours* printings — and padhard
<https://padhard.heygabi.ai/work/642> for two tabs each with a NAMED card.

Two questions carried in from round 2 (moved to [`DONE.md`](DONE.md)
2026-09-05), because they are answered by looking at the same page:

- ☐ his format list said *"hardcover paperback cover audio ebook"*; "cover" was
  read as a slip between hardcover and paperback. Confirm on the tab strip.
- ☐ neither the sprayed-edges copy nor the lent-out copy is `is_signed` in the
  data, so his example's *"signed"* word will not appear even after linking —
  are those copies actually signed (a data fix, his call), or was the example
  illustrative?

## ☑ BUILT + MIGRATED + SWEPT + DEPLOYED TO BOTH 2026-09-03 — EDITION NOTE: the "no barcode printed on this copy (owner-verified)" text moved out of the edition NAME into a note on the edit page (owner ask 2026-09-03 17:22 Phoenix) — ☐ owner review

Owner, verbatim: *"Also remove the no bar code part from the title and put
it into a note in the edit page of the edition entries"*.

**Measured 17:30 Phoenix** (`SELECT … FROM edition WHERE edition_name LIKE
'%owner-verified%'`) — **MAIN 9 rows, padhard 1 row**:

| Instance | id | work | format | `edition_name` today |
|---|---|---|---|---|
| MAIN | 307–311 | 224–228 | hardcover | `Illumicrate Exclusive - no ISBN printed on this edition (owner-verified)` |
| MAIN | 378 | 263 | hardcover | `V1 Limited Edition hardcover — No barcode printed on this copy (owner-verified)` |
| MAIN | 379 | 263 | hardcover | `V1 Limited Edition Standard hardcover — No barcode printed on this copy (owner-verified)` |
| MAIN | 450 | 7 | paperback | `No barcode printed on this copy (owner-verified)` — the WHOLE name |
| MAIN | 470 | 33 | paperback | `No barcode printed on this copy (owner-verified)` — the WHOLE name |
| padhard | 426 | 433 | hardcover | `Allural — No barcode printed on this copy (owner-verified)` |

`edition` has **no note column** (columns: id, work_id, isbn13, isbn10,
asin, format, edition_name, publisher, published_year, pages, language,
cover_url, source, source_url, cwa_book_id, created_at, updated_at,
edition_kind, collects). So this is a MIGRATION (`migrations/0460_…`, last
is `0450_audiobook_match_review.sql`), a schema/route change
(`updateEditionSchema` in `@lc/core`, `updateEdition` in `packages/db`,
`PATCH /api/editions/:id` in `apps/worker/src/routes/catalog.ts`), an edit-page
field (`apps/web/src/components/Editions.tsx`), and a **data sweep on both
instances** that splits the suffix off (` — No barcode…` / ` - no ISBN…`)
into the note. The two whole-name rows (#450, #470) get the name
*"Standard edition"* — today's precedent for a plain paperback with no
distinguishing name (say so on review; ☐ owner may rename).

☑ migration 0460 → ☑ schema + route + db → ☑ edit-page note field (shown
and editable per edition entry) → ☑ sweep script with `--dry-run` and
`--friend` → ☑ migrate PAIR → ☑ sweep on BOTH (report both counts: MAIN 9,
padhard 1 expected) → ☑ deploy PAIR → ☑ live proof on /work/263 (names
clean) → ☐ owner sees the note on ✎ Edit → editions (not checked — the edit
page needs a sign-in this proof did not have) → ☐ owner may rename #450 /
#470 from *"Standard edition"*.

### ✅ BUILT 2026-09-03 — commit `47386c8` — ✅ **MIGRATED, SWEPT AND DEPLOYED TO BOTH 17:57 Phoenix**

- **Migrated 17:55** — `npm run db:migrate:both`: `0460_edition_note.sql` ✅ on
  `library-catalog` and ✅ on `library-catalog-2nd`.
- **Swept 17:56** — `node scripts/split-edition-note.mjs --remote --apply`
  (and `--friend`): **MAIN 9 matched / 9 names rewritten / 9 notes written /
  2 whole-name → "Standard edition" (#450 Dungeon Born, #470 Unmapped)**;
  **padhard 1 / 1 / 1 / 0** (#426 → *Allural*). Re-read after: MAIN
  `edition_name LIKE '%owner-verified%'` → **0 rows**; #307 *Illumicrate
  Exclusive*, #378 *V1 Limited Edition hardcover*, #379 *V1 Limited Edition
  Standard hardcover*, each with the phrase in `note`; padhard #426 *Allural*
  + note.
- **Deployed 17:57** — same pair as round 3 above (MAIN `064ec342`, friend
  `7d27c891`, bundle `index-D8DRuBYK.js`); /work/263's card names carry no
  suffix and the string *owner-verified* appears nowhere on the page.
- ⚠️ **NOT verified:** the Note field on the edit page (needs a signed-in
  session), a round-trip save through `PATCH /api/editions/:id`, the
  "no barcode" tick now writing `note` instead of the name.

- **`migrations/0460_edition_note.sql`** — `ALTER TABLE edition ADD COLUMN note
  TEXT`. ⚠️ **Run against NO remote** — the migrate PAIR is the conductor's.
  NULL here is an **absence** (nobody wrote a note), unlike `edition_kind`'s
  NULL, which is the positive claim *"ordinary printing"* (0050).
- **`@lc/core`** — `note` on the edition create/update schemas: trimmed, empty →
  null, capped at 500 chars. ⚠️ Deliberately **not** added to `blankSiblingOf`'s
  marks: two printings that differ only in somebody's remark are still two rows
  nobody can tell apart.
- **`@lc/db`** — `EditionRow.note`, `EDITION_COLS`, the INSERT, the UPDATE and
  the change-log diff. The contract test now pins `note` in `EDITION_COLS`, for
  the reason `cover_url` is pinned there: dropped from the SELECT it would
  render empty and every save would silently clear a verified remark.
- **`Editions.tsx`** — a **Note** textarea per edition entry, and a muted
  `📝 …` line on the row when it is set. ⚠️ **The "no barcode" TICK now writes
  `note`, not the name** — leaving it writing the name would have re-broken
  every row the sweep fixes, on the next tick. `RescanPrompt.tsx` and the two
  `createEdition` callers in `Copies.tsx` carry it through
  (`NewPrintingDetails.note`). ⚠️ No new 409 risk from `blankSiblingOf`:
  `newPrintingNeedsName` already forces a name in exactly the case the server
  would refuse.
- **`scripts/split-edition-note.mjs`** (+ `scripts/test/split-edition-note.test.mjs`)
  — dry by default, `--apply` (or `--commit`) writes, `--remote` / `--friend` as
  every other sweep. Splits at the **LAST** ` — ` / ` - ` before the marker, so a
  name's own dash survives; a name that is NOTHING BUT the phrase becomes
  **"Standard edition"**; an existing note is **never overwritten** (that row is
  printed under NEEDS THE OWNER and skipped). The marker is `owner-verified`,
  not `NO_BARCODE_NOTE` — production carries two wordings and only the
  parenthetical is common to both.
- **Display:** the note shows on the **edit page** only. It is deliberately NOT
  in a shelf card's headline (that is the printing's identity) and no shelf
  surface reads it yet — ☐ say whether he wants it as a muted line under a
  card's meta.

⚠️ **GOTCHA MEASURED WHILE BUILDING IT — belongs in
[`info/gotchas.md`](info/gotchas.md) when someone next touches that file:** a
`SELECT` naming a column D1 does not have comes back from `scripts/lib/d1.mjs`'s
`query()` as an **EMPTY ARRAY, not an error**. The first dry run printed
*"editions matched … 0"* against a MAIN catalog holding nine of them, and said
DRY RUN as if all were well. `requireNoteColumn` now reads
`pragma_table_info('edition')` first and refuses with an actionable message, so
this sweep can never report a zero that means "no such column".

**Measured at the commit:** `npm test` **2311 pass / 0 fail**; `npm run
typecheck` and `npm run build` clean. **DRY-RUN PROOF against MAIN** (read-only,
zero writes, run through the pure `planRow` because the column does not exist
remotely yet): **all 9 rows matched and parsed** — the five Illumicrate rows →
*"Illumicrate Exclusive"*, #378/#379 → *"V1 Limited Edition hardcover"* / *"V1
Limited Edition Standard hardcover"*, and #450 *Dungeon Born* + #470 *Unmapped*
→ **"Standard edition"** (whole name was the note).

⚠️ ~~**NOT VERIFIED:** no migration run anywhere, no write to any remote, nothing
seen on a live page. **padhard's 1 row was not re-measured today** — the 17:30
figure above stands and is now hours old.~~

⚠️ **Corrected 2026-09-05 (AUD-library): that paragraph was written at the
commit and contradicts the "MIGRATED, SWEPT AND DEPLOYED TO BOTH 17:57"
subsection directly above it, which is the same section.** Re-measured today
against BOTH production D1s with
`SELECT COUNT(*) FROM edition WHERE edition_name LIKE '%owner-verified%'`:
**`library-catalog` 0 rows, `library-catalog-2nd` 0 rows** — the sweep landed
on both and stayed landed, and padhard's 1 row IS now re-measured. Still true:
the Note field, the row's note line
and the rewired tick have **no test** (no jsdom in this harness).

☐ **OWNER REVIEW:** open <https://library.heygabi.ai/work/263> → ✎ Edit this
book → **Editions & copies**, and check the **Note** textarea on a printing
carries *"No barcode printed on this copy (owner-verified)"* and survives a
save. ⚠️ The edit page needs a sign-in, which is why no session can close this.
Also ☐ he may rename editions **#450** (*Dungeon Born*) and **#470**
(*Unmapped*) from *"Standard edition"* — both still carry that name, measured
2026-09-05.

## ☐ Audio-verdict residue — 1 step left, and it is the OWNER’s: press "Yes this is it" once (~~measure the `rejected` filter~~ MEASURED 2026-09-06 and **SHIPPED to BOTH instances 2026-09-07** — that bullet moved WHOLE to [`DONE.md`](DONE.md) · ~~find padhard’s 27 fold rows~~ FOUND 2026-09-06, below) (from part B, shipped 15:32 — the section is in [`DONE.md`](DONE.md))

- ☐ **Owner:** press *"Yes, this is it"* once on <https://library.heygabi.ai/work/347>
  (✎ Edit this book → Audio) — the route has never written a verdict against a
  real D1; the first press is the end-to-end proof.
- ✅ **padhard's `fold` rows render nowhere — FOUND 2026-09-06 (W13-LIB), and it
  is the FIRST hypothesis, measured. It is not a rendering bug and there is
  nothing to deploy.**
  <https://padhard.heygabi.ai/series/He%20Who%20Fights%20with%20Monsters> (12
  fold rows) and <https://padhard.heygabi.ai/series/Dungeon%20Crawler%20Carl>
  (8) both said *"Held: 1 in print. None of them are in the audiobook catalog"*
  with no audio chip on any rung.

  **The rows ARE read.** `packages/db/src/series.ts:499-507` selects every
  `audiobook_series_holding` row for the series (`stale_at IS NULL`), and
  `toAudioRungInput` (`:641`) hands them to `seriesCompleteness` as
  `context.audio`. Nothing filters them out.

  🔴 **They have no RUNG to annotate, because `highestKnown` is computed from
  `volumes` ALONE — the audio rows are deliberately not a source of it.**
  `packages/core/src/completeness.ts:416-417` builds `knownPositions` from owned
  works plus `series_volume` rows only; the loop at `:431` runs
  `floor..highestKnown`, and the ⚠️ note at `:438-442` says why that ceiling may
  never be raised by any other rule (*"Raise that ceiling by any other rule and
  the whole module starts inventing books"*). Migration 0090's own header says
  the same thing in one line: **"This table adds no rungs to any ladder. It
  annotates existing ones."**

  🔴 **And padhard has NO `series_volume` rows at all — the thing that would
  create the rungs.** Measured 2026-09-06 against both production D1s:

  | | `library-catalog` | `library-catalog-2nd` |
  |---|---|---|
  | `series_volume` rows | **159** | **0** |
  | live `audiobook_series_holding` rows | 197 | 149 |
  | …with **no** matching `series_volume` row | 72 | **149 (all of them)** |
  | live `fold` rows | 1 (of 6) | **34** (was 27 on 2026-09-03; the sweep has grown it) |

  So on *He Who Fights with Monsters* she holds work **329** at
  `series_index_sort = 1`, nothing attests a volume 2, `highestKnown = 1`, the
  loop runs `p = 1..1`, that rung is owned — **zero gaps drawn, and the 12 fold
  rows at indices 1–12 attach to nothing.** Same shape for DCC (work 25, index
  1, 8 fold rows) and Skyward (work 347, index NULL, 7 fold rows).

  ⚠️ **Migration 0090's invariant is FALSE in production and that is the real
  finding.** Its header claims *"Every row written here has a matching
  `series_volume` row, by construction"* — true only if BOTH backfills run, and
  on padhard only the holdings one ever has.

  ⚠️ **This is NOT a bug to fix here, and it must not be fixed by hand.** It is
  the already-tracked `AUDIOBOOK_SWEEP_MODE` flip — both instances are
  `"shadow"` (`apps/worker/wrangler.toml:394` and `:720`), and the sweep tick
  plans `series_volume`/`series_check` under that same switch with deliberately
  no second switch. **This section of `TODO.md` (line ~237) already records
  "padhard's `series_volume` is EMPTY (0 rows, 0 checks) — nobody was running
  that script on her instance, which is the size of what enforcing this half
  would land."** That IS this item's answer, from the other end. The one-off
  alternative, `npm run backfill:series-volumes -- --remote --friend --commit`,
  would pre-empt a gated owner decision on Diva's live instance and add
  "you are missing this book" claims to her series pages — so it was **not
  run**.

  **Where the owner saw "a lot":** migration 0450's header already answered
  it — *"'A lot' was padhard's 27 SERIES-level `fold` rungs, which this table
  does not touch."* They are visible in the DATA, not on any page, and they will
  become visible on the day the sweep enforces.

  Review, both instances — **main's one live fold row is *The Twilight Saga*
  index 1** (*"Twilight Tenth Anniversary/Life and Death Dual Edition"*); its
  other five are all `stale_at 2026-09-06 00:00:18` (four *Arcane Pathfinder*,
  one *Legion*):
  <https://padhard.heygabi.ai/series/He%20Who%20Fights%20with%20Monsters> ·
  <https://padhard.heygabi.ai/series/Dungeon%20Crawler%20Carl> ·
  <https://library.heygabi.ai/series/The%20Twilight%20Saga>


## ☐ "Signed" typed into the edition name — ✅ **SWEEP APPLIED TO BOTH INSTANCES 2026-09-03**, 2 of 2 steps left: **4 copies to link by hand** (re-measured 2026-09-05) and **one owner answer on edition parity** (owner ask 2026-09-03 ~13:00)

**Owner, verbatim (Discord/session, 2026-09-03):** *"Side project, Diva marked books as
signed manually in edition, sweep those and apply the button. Also diva's catalog
doesn't have editions like mine. Global rule apply all catalog changes to both
catalogs. Make shared global components and templates so they stay in sync"* — then
*"Make them all standard edition and signed instead of signed in the edition. Keep
the hardcover and paperback if available default to paperback if unknown"* — then
*"You're looking for padhard library not library"*.

Diva = Samantha Hardman = the `[env.friend]` instance `padhard.heygabi.ai`, D1
`library-catalog-2nd` ([`access/second-instance.md`](access/second-instance.md)).

✅ **Follow-up APPLIED 2026-09-03 14:58 Phoenix — owner: *"For books that lost
signed and became null make them standard edition"*.** Every edition the sweep
left with `edition_name IS NULL` now reads **`'Standard edition'`** (a data
write, not a display rule — the other ~440/~500 unnamed editions per instance
were not asked about and are untouched). Both instances, by explicit id list:

| | MAIN | padhard |
|---|---|---|
| rows named | **4** (#620/#621 *Something*, #622/#623 *Uncapped* — the four that were only "Signed"; the 16 that kept their other words were not touched) | **63** — recovered as *unnamed edition with a linked `is_signed=1` copy* (62) + work #136 *Mate*'s edition #135 (the one whose copy is still the owner's to pick); 63 = the sweep's 63 exactly |
| `edition_kind` | still NULL on all | still NULL on all 63 |
| rendered proof | not checked | <https://padhard.heygabi.ai/work/561> reads *Standard edition · OWNED · ✍ Signed · Paperback* (14:59) |

⚠️ `updated_at` was bumped by this write; the 14:19/14:33 sweeps had NOT bumped
it (measured — the padhard copies still carry their 08-22…08-28 stamps), which
is why the padhard set had to be recovered from the signed-copy join rather
than from a timestamp.

**Measured 2026-09-03 ~13:05 Phoenix on her D1 (read-only `d1 execute`):**

| Fact | Number |
|---|---|
| editions with `signed` in `edition_name` | **63** (47 paperback, 16 hardcover; 59 named exactly "Signed", 4 with more words: "Signed special" ×2 — already `edition_kind='collectors'` — "Signed deluxe edition", "After light edition/ signed") |
| of those, `edition_kind` set | 2 (the "Signed special" pair) |
| copies with `is_signed=1` on the whole instance | **4** |
| signed-named editions with NO copy linked | **55** — the work's copy sits with `edition_id NULL` (54 works have exactly ONE such copy, 1 work has several) |
| copies with no edition at all | 557 of 677 (main instance: 437 of 448 — same shape, so "link the copy" is not what "editions like mine" means) |
| works with no edition row | 15 (main: 0) |
| last migration | `0440_billing_cache.sql` — same as main |

⚠️ The signed button is `copy.is_signed` (`Copies.tsx` "Mark signed", migration
0001; 0430 explains why signed is a COPY fact). An edition row cannot be "signed";
the sweep therefore has to **link the work's unlinked copy to the edition and flag
the copy**, which is the same mechanism as the "link the unlinked copies" heading
below.

**Plan as specified by the owner (each row with `signed` in the name):**
1. `edition.edition_name → NULL`, `edition.edition_kind → NULL` — that IS "standard
   edition" in this schema (0050: NULL = ordinary printing, no badge). The 4
   multi-word names lose their other words too ("make them ALL standard") — listed
   above so he can veto any.
2. `edition.format` kept as is (all 63 are already hardcover or paperback); any row
   that were neither would default to `paperback`.
3. The copy: if the edition has a linked copy, `is_signed=1`; if not, link the
   work's sole `edition_id NULL` copy to it and set `is_signed=1`. The one
   many-copies work is reported, not guessed.
4. Dry-run by default, `--commit` to write, `--friend` for her D1 — the existing
   sweep idiom (`scripts/sweep-special-editions.mjs`). Run on BOTH instances (main
   is expected to match 0 rows; say so with the number).

### ✅ The sweep half — BUILT AND APPLIED to padhard, 2026-09-03 14:19 Phoenix

`scripts/sweep-signed-editions.mjs` (+ `scripts/test/sweep-signed-editions.test.mjs`,
16 unit tests on the pure `planRow` / `resolveCopyCollisions`; full suite **2234
pass / 0 fail**). Dry run is the default, `--commit` writes, `--friend` requires
`--remote`. Commit `a4153bc`.

**Applied on padhard — the dry run reproduced the measured table above exactly,
then `--commit` wrote 122 statements:**

| | |
|---|---|
| editions matched | **63** |
| names cleared → NULL | **63** |
| kinds cleared → NULL | **2** (the "Signed special" pair) |
| formats defaulted to paperback | **0** (all 63 were already hardcover/paperback, as measured) |
| copies flagged (already linked) | **5** |
| copies **linked + flagged** in one UPDATE | **54** |
| rows needing the owner | **1** |
| statements written | **122** |

**Verified after the write, not assumed:**

- re-running the dry run reports **0 editions matched** — idempotent, and the
  proof is the same command anyone can re-run;
- `SELECT COUNT(*) FROM copy WHERE is_signed=1` on `library-catalog-2nd` =
  **63** — exactly the 4 that pre-existed plus the 59 this wrote (5 + 54);
- spot-checked copies #489 / #562 / #606: each now carries its edition_id AND
  `is_signed=1`.

Review it: <https://padhard.heygabi.ai/> — e.g.
[work 561 *Level Me Up*](https://padhard.heygabi.ai/work/561),
[work 488 *Destroyers of the Light*](https://padhard.heygabi.ai/work/488),
[work 604 *Everything's Better with Lisa*](https://padhard.heygabi.ai/work/604).
The Editions panel now shows a plain printing with no name; the signed fact is
the lit **Mark signed** toggle on the copy.

**☐ ONE ROW NEEDS THE OWNER (padhard).** ~~Its edition was normalised like the
rest, but no copy was flagged, because which copy is signed is not in the
database:~~

⚠️ **Corrected 2026-09-05 (AUD-library) — HALF of this is now answered, and it
was not answered here.** Re-measured against production `library-catalog-2nd`
(`SELECT id, edition_id, is_signed FROM copy WHERE work_id = 136`): copy
**#320 carries `is_signed = 1`** and copy **#131 does not**. So *"no copy was
flagged"* is no longer true — somebody (Diva or the owner, through the UI)
answered the *which one is signed* question. What is **still** open is only the
LINK: neither copy carries an `edition_id`, so #320 is a signed copy attached
to no printing.

**The one statement left:**
`UPDATE copy SET edition_id = 135 WHERE id = 320;` on `library-catalog-2nd`, or
the *"Which printing do I own?"* control on
<https://padhard.heygabi.ai/work/136> → ✎ Edit this book → Editions & copies.
⚠️ Confirm with Diva that #320 is the copy she meant before linking — this
audit measured the flag, it did not witness her setting it.

| Work | Was | Why it was not guessed (2026-09-03) |
|---|---|---|
| work **#136 "Mate"** (edition #135) | `edition_name = 'Signed'` | the work has **2 unlinked copies (#131, #320)** and neither is linked to the edition. Ask Diva which one she got signed, then `UPDATE copy SET edition_id = 135, is_signed = 1 WHERE id = <the one>;` |

**The 4 multi-word names, as applied** (the owner said "make them ALL standard",
so the extra words were deleted — listed here because that is the only remaining
record of them, and any one of them is restorable by hand):

| Edition | Work | Name deleted |
|---|---|---|
| #423 | A Kiss of Daggers | "Signed deluxe edition" |
| #503 | When I Picture You | "After light edition/ signed" |
| #632 | The Ashes and the Star-Cursed King | "Signed special" (+ `edition_kind='collectors'`) |
| #633 | Songbird and the Heart of Stone | "Signed special" (+ `edition_kind='collectors'`) |

### ✅ MAIN matched **20** rows — the word STRIPPED and the copies flagged, applied 2026-09-03 14:33 Phoenix

The expectation in the plan above was 0. It is 20, and **committing them would
be wrong**: unlike Diva's bare "Signed", these names are real vendor prose, which
migration 0050 says `edition_name` exists to keep byte-for-byte —
**"Kickstarter signed paperback" ×15**, "Campaign-only exclusive hardcover,
signed extras", "Collector's Edition Trilogy — Book 1 Signed & Numbered",
"Signed Leatherbound (two-volume set: …)", and two bare "Signed" rows
(*Something* #620/#621, *Uncapped* #622/#623).

Main's dry run in the DEFAULT mode: 20 matched, 20 names + 3 kinds would clear, 0
formats defaulted, 15 copies would be linked+flagged, **5 need the owner**. That
run was never committed, and the reason it was not is the whole of this section.

✅ **Owner answered 2026-09-03 14:26 Phoenix:** *"I think remove signed from the
name keep the rest, mark them all signed"*.

#### What was built — `--strip-word`, a second MODE of the same script

Commit `e23a432`, on `scripts/sweep-signed-editions.mjs` (**not** a second
script — one canonical sweep, two modes). `stripSignedWord()` removes the WORD
(case-insensitive, word-boundary) and keeps the rest; `edition_kind` is
**untouched** in this mode; `format` keeps the same hardcover/paperback rule;
*"mark them all signed"* is read literally — **every** copy of the work is
flagged, linked or not — while LINKING stays as conservative as it was.
21 new unit tests (**2255 pass / 0 fail** whole repo, up from 2234), including
the six before/after pairs the owner checked.

Two asymmetries in the name mapping, each pinned by a real name:

| Rule | Because |
|---|---|
| a connector glued to the word's **right** goes with it | "Book 1 Signed **&** Numbered" → "Book 1 Numbered" — the `&` joined *Signed* to *Numbered*, and one of them is gone |
| a connector on its **left** stays | "hardcover**,** signed extras" → "hardcover, extras" — the comma joins *hardcover* to an item that still exists |
| the remainder is capitalised only when the word was at the **start** | "Signed special" → "**S**pecial" — the only case where deleting a word promotes a lower-case one into first position |
| a dangling connector at either end is trimmed | "After light edition**/** signed" → "After light edition" |

⚠️ **The one thing it will not do:** `"signed"` inside another word ("cosigned").
The SQL's `instr` matches it, the word-boundary strip does not, so such a row is
printed under *word not found* and **left alone rather than mangled**. There are
none on either instance (measured 2026-09-03) — but a future one would sit in
the match set forever rather than being silently rewritten, which is the right
way round.

#### Applied to MAIN — the numbers, and the before → after table

`node scripts/sweep-signed-editions.mjs --remote --strip-word --commit`,
**36 statements**, 2026-09-03 14:33 Phoenix.

| | |
|---|---|
| editions matched | **20** |
| names rewritten (word removed, rest kept) | **16** |
| names emptied to NULL (were only "Signed") | **4** |
| names left alone (not a word) | **0** |
| kinds cleared | **0** — never, in this mode |
| formats defaulted to paperback | **0** (all 20 were already hardcover/paperback) |
| copies flagged | **1** |
| copies **linked + flagged** in one UPDATE | **15** |
| rows to link by hand | **5** |

⚠️ **This table is now the ONLY record of the old names** — the column was
overwritten, so any one of these is restorable only from here:

| Edition | Work | Before | After |
|---|---|---|---|
| #316 | Dungeon Crawler Carl: Crocodile | "Campaign-only exclusive hardcover, signed extras" | "Campaign-only exclusive hardcover, extras" |
| #319 | The Primal Hunter | "Collector's Edition Trilogy — Book 1 Signed & Numbered" | "Collector's Edition Trilogy — Book 1 Numbered" |
| #321 | Words of Radiance | "Signed Leatherbound (two-volume set: Vol 1 ISBN 9781938570308, Vol 2 ISBN 9781938570315)" | "Leatherbound (two-volume set: Vol 1 ISBN 9781938570308, Vol 2 ISBN 9781938570315)" |
| #336–#341 | Tamer: King of Dinosaurs Books 1–6 | "Kickstarter signed paperback" | "Kickstarter paperback" |
| #349 | Monster Empire Book 1 | "Kickstarter signed paperback" | "Kickstarter paperback" |
| #351–#355 | Tamer: King of Dinosaurs Books 7–11 | "Kickstarter signed paperback" | "Kickstarter paperback" |
| #358 | Monster Empire Book 2 | "Kickstarter signed paperback" | "Kickstarter paperback" |
| #620 | Something (paperback) | "Signed" | NULL |
| #621 | Something (hardcover) | "Signed" | NULL |
| #622 | Uncapped (hardcover) | "Signed" | NULL |
| #623 | Uncapped (paperback) | "Signed" | NULL |

**Verified after the write, not assumed:**

- re-running the dry run reports **0 editions matched, 0 statements** — the same
  command anyone can re-run;
- `SELECT COUNT(*) FROM copy WHERE is_signed=1` on `library-catalog`:
  **25 before → 41 after**, exactly the 16 this wrote (15 linked+flagged + 1
  flagged) and nothing else;
- `SELECT id, edition_name, edition_kind, format FROM edition WHERE id IN
  (316,319,321,336,620,621,622,623)`: the apostrophe in *Collector's* and the em
  dash both survived intact, and **#316/#319/#321 still carry
  `edition_kind='collectors'`** — the proof that this mode leaves the kind alone.

Review it: [work 220 *Words of Radiance*](https://library.heygabi.ai/work/220),
[work 478 *Something*](https://library.heygabi.ai/work/478),
[work 32 *Uncapped*](https://library.heygabi.ai/work/32) — and any Tamer volume,
e.g. [work 243 *Tamer: King of Dinosaurs Book 1*](https://library.heygabi.ai/work/243)
(edition #336), where the Editions panel should now read "Kickstarter paperback"
with copy #123's **Mark signed** toggle lit.

**padhard in the same mode: 0 editions matched, 0 statements** — as expected, the
full sweep already cleared every one of her names on 2026-09-03 14:19. Run and
reported rather than assumed.

☐ **FIVE ROWS TO LINK BY HAND (MAIN).** ⚠️ Every copy involved **is already
flagged signed**; what is missing is only which *printing* it belongs to, which
is not derivable from the database:

✅ **Re-measured 2026-09-05 (AUD-library) against production `library-catalog`
— all of it is still open, nothing has drifted:** copies **#169, #382 and #407
each read `edition_id = NULL` and `is_signed = 1`**, and work **#32
(*Uncapped*) still has `COUNT(*) = 0` copy rows**. So the three statements
below are exactly the three still to run, and *Uncapped* still needs its copy
created in the UI first.

| Work | Editions | Why it was not guessed |
|---|---|---|
| #220 *Words of Radiance* | #321 | the work has **2 unlinked copies (#169, #382)** — both flagged signed, neither linked. Pick the leatherbound one: `UPDATE copy SET edition_id = 321 WHERE id = <the one>;` |
| #478 *Something* | #620 (paperback) **and** #621 (hardcover) | **two signed editions, one unlinked copy #407.** The copy is flagged; which printing he owns is the question. `UPDATE copy SET edition_id = <620 or 621> WHERE id = 407;` |
| #32 *Uncapped* | #622 (hardcover), #623 (paperback) | ⚠️ **the work has NO copy row at all** — nothing to flag, and a copy is never invented. Add the copy in the UI first, then mark it signed. |

**Still open — "diva's catalog doesn't have editions like mine" — MEASURED
2026-09-03 14:20, it is the THEME:** both hosts serve the same bundle
(`assets/index-BTMKoh3U.js`), the same eight tabs and the same controls. In the
owner's browser `library.heygabi.ai` runs his chosen *cyberpunk/dark* (uppercase
headings) while `padhard.heygabi.ai` falls to its per-host default *hearts/dark*
(`DEFAULT_THEME = "hearts"` in `[env.friend.vars]`, no theme stored for that
host). Same tab, different clothes. Second visible difference is data: her
printing came from a barcode scan (the "recorded as a paperback until someone
says otherwise" note); his is a hand-recorded box set. Reported to the owner.

⚠️ **What MAIN found that the friend data did not** — and it is now guarded in
code: *Something* has **two** signed editions (#620 paperback, #621 hardcover)
and **one** unlinked copy #407. A per-row plan would have linked #407 to #620
and then re-linked it to #621 — last write silently wins, report claims two.
`resolveCopyCollisions` sends both claimants to the owner instead.
Padhard has no such collision (checked).

~~**Still open — "diva's catalog doesn't have editions like mine":** both instances
run the same build (every deploy in `deploys.log` lands as a pair) and the same
migrations, so this is a DATA or a rendered-UI difference, not a missing feature.
Needs one owner answer: what he sees on his that he does not see on hers.~~

⚠️ **Corrected 2026-09-05 (AUD-library): this was a DUPLICATE of the
"MEASURED 2026-09-03 14:20, it is the THEME" block a few paragraphs above** —
the same open question with two homes in one section, and this copy is the
older, weaker one (it stops at *"a DATA or a rendered-UI difference"*; the
other one measured which, and found the theme). Struck rather than deleted.
**The live version of the question is the THEME block above**, and its one
owner answer is still outstanding. Re-confirmed today that the "same build"
half holds: both hosts serve `assets/index-BcUnvzMK.js` (read 20:17Z) and both
answer `/api/health` with the same `version` and feature flags.

**Global rule (written to `~/.claude/CLAUDE.md` 2026-09-03):** every catalog change
lands on BOTH instances — one build, deploy pair, migration pair, sweeps run with
`--friend` too; posture vars mirrored unless a difference is deliberate and
documented in `second-instance.md`.


## ☐ Billing phase 3 landed INERT — 1 of 2 steps left: 🔴 OWNER writes a deny rule, then the flip to shadow (2026-09-02)

✅ **Re-verified 2026-09-05 (AUD-library):** `BILLING_POLICY = "off"` on BOTH
instances (`apps/worker/wrangler.toml` lines 288 and 550), and
`scripts/research-queue.mjs:99` still hard-codes `const OWNER_USER_ID = 1`.
~~So both halves below are genuinely open, exactly as written.~~ ⚠️ **Superseded
2026-09-05 (W2-LIBCLI): the second half is now BUILT** — see the pointer below.
Both re-measured facts still hold: `BILLING_POLICY` is `"off"` on both
instances, and `OWNER_USER_ID = 1` is deliberately unchanged (it is a provenance
stamp, not an authorisation; the CLI gate resolves on the SITE instead).

✂️ **2026-09-05 (agent W2-LIBCLI, `bbc693b`):** step **2 — the five CLI scripts
(L9–L13)** — is BUILT and its section moved WHOLE to [`DONE.md`](DONE.md). All
five now honour spending policy as a warning with `--ignore-policy`, through one
helper (`scripts/lib/billing-cli.mjs`); tests 2428 → 2476, typecheck clean, **no
deploy needed** (they run from the owner's shell). ⚠️ Two carried-forward
gaps that step 1 needs to know about, both in that DONE entry: the registry
declares `cli.backfill` with `principals: ['person']`, so the Spending panel's
own cell writes an `everyone` rule the CLI's `system` door will never see; and
`ESTATE_APP_TOKEN_LIBRARY` / `_LIBRARY2` are readable nowhere on this machine,
so the CLI gate reports the policy UNKNOWN and proceeds until one is set
([`access/secrets.md`](access/secrets.md)).

The build is on both instances (`e7b3f6b`, versions `77a9f67c` / `37b83f8b`) and
KI-13 is closed. What is NOT done:

### 1. 🔴 OWNER ACTION — write a throwaway deny rule for library AND library2 from the Spending panel, then the conductor flips shadow

**The one-line change, per instance**, in `apps/worker/wrangler.toml`:

| Instance | Line | Today | Next |
|---|---|---|---|
| main | `[vars]` block, beside `ESTATE_APP = "library"` | `BILLING_POLICY = "off"` | `"shadow"` |
| padhard | `[env.friend.vars]`, beside `ESTATE_APP = "library2"` | `BILLING_POLICY = "off"` | `"shadow"` |

⚠️ **`apps/worker/src/lib/billing-gate.test.ts` reads that file and FAILS unless
both say `"off"`** — deliberately. Update the assertion in the same commit as
the flip, so a flip can never ride along on an unrelated deploy (design §4.2).
Then deploy that instance alone (`npm run deploy` or `npm run deploy:friend`),
never `deploy:both`, because **one site at a time** is the rule.

**Reading the soak:** `npm run tail --workspace @lc/worker`, then
`jq 'select(.evt=="billing_policy")'`. Each line carries `would_deny` AND
`proceeded` — the second field is the one the estate paid to learn it needed
(`catalog-platform/docs/info/audiobook-auth-soak-2026-08-16.md`: a soak whose
criterion cannot be falsified is not a soak).

**Flip shadow → enforce only when BOTH hold over ≥ 7 days** (§4.2):
1. **Zero `"would_deny":true`** on any feature the owner did not switch off.
2. ⚠️ **At least one `"would_deny":true`** on a feature he DID switch off, on
   that site. Without this half, "zero denials" is indistinguishable from "the
   instrument never ran" — which is exactly the `0 of 0 — unmeasured, not clean`
   verdict the audiobook soak reached.

⚠️ **Nothing can be measured until a rule exists.** The `billing_policy` table
has no row for `library` or `library2` today, so shadow would log a stream of
`would_deny:false` and satisfy criterion 1 while failing criterion 2 forever.
Write the throwaway deny FIRST, from the Spending panel on
<https://heygabi.ai/admin/>.

> ✂️ **2026-09-05:** *"### 2. The CLI scripts (L9–L13) are still ungated,
> deliberately"* moved WHOLE to [`DONE.md`](DONE.md) — built by agent W2-LIBCLI,
> commit `bbc693b`. One helper (`scripts/lib/billing-cli.mjs`) called by all
> five; the deny stops the run before the first paid call and `--ignore-policy`
> always goes through. See the pointer at the top of this section for the two
> gaps step 1 inherits.


> ✂️ **2026-09-02:** *"The audiobook deep link is a SEARCH, and on a
> series-named title it finds 16 books"* moved WHOLE to [`DONE.md`](DONE.md) —
> the link now searches the sibling catalog's **verbatim** title
> (`raw_title` / `audioKey`) instead of our stripped one, measured over that
> site's own 1,087 cards: **824 → 886** books reached uniquely, the one **dead
> search closed**, walls of ten-or-more **48 → 17**. ⚠️ It does NOT close the
> reported case — *The Wandering Inn* goes 16 → 14 and cannot go lower, because
> a numeral cannot discriminate under substring matching. That residue is
> [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md) **KI-14**, with what would settle it.

---

## ☑ NOTHING TO BUILD — DATA: link the unlinked copies on the multi-printing works, so the shelf can name them — ☐ a person, one work at a time (2026-09-02)

Fallout of the shelf change above, and a **data** task, not a code one. Where a
work has **two printings of one format** and its copies carry no `edition_id`,
the shelf can no longer name the edition — correctly, because with two
candidates a borrowed name is a guess (that was the work-220 fabrication the
change removed). Such a row renders the format word plus its per-copy chips.

**Work 220 (*Words of Radiance*) is the worked example.** Two owned copies —
one `is_signed`+`leatherbound`, one `slipcase` — against two hardcover
printings: Dragonsteel's *"Signed Leatherbound (two-volume set…)"* and Tor's
*"Volume of the slipcase set"*. The attribution is obvious **to a human** and
the copy flags all but spell it out, but ⚠️ **inferring it in code would be
exactly the guess the invariant forbids** — matching special-edition prose to
copy booleans is a heuristic, and a wrong match is a fabricated identity on the
owner's own shelf. So it is a person's call, one work at a time.

**How:** the edit box's **Editions & copies** tab, *"Which printing do I own?"*
on each copy (`Copies.tsx`). Setting `copy.edition_id` immediately upgrades the
row from `resolvedBy: null` to `'linked'` and the headline from *"Hardcover"* to
the printing's own name — no deploy, no migration.

~~**Scope, measured 2026-09-02:** **22** (work, format) pairs in production hold
more than one printing of the same format. Not all of them have unlinked copies;
that narrowing has NOT been measured.~~

✅ **Scope, re-measured 2026-09-05 (AUD-library) against production
`library-catalog` — the narrowing this asked for is now a number:**

| | |
|---|---|
| (work, format) pairs holding **more than one printing** | **23** (was 22 on 2026-09-02) |
| of those, pairs whose work has **at least one copy with `edition_id IS NULL`** | **20** |

So **20 works** are worth a person's attention, not 23 — and the set has grown
by one pair in three days, because it grows whenever a second printing is
recorded.

⚠️ **This is the MAIN instance only.** padhard was not measured for this, and its
copies are far more often unlinked (557 of 677 carried no edition on
2026-09-03), so its number is probably much larger and is unknown.

☐ **Where to do it:** each work's ✎ Edit this book → **Editions & copies** →
*"Which printing do I own?"*. No deploy, no migration. Start with the worked
example, <https://library.heygabi.ai/work/220> (*Words of Radiance*).

> ✂️ **2026-09-02:** *"SHIPPED-NOT-DEPLOYED: the donor alias rung is on `main`
> and NOT yet on either Worker"* moved WHOLE to [`DONE.md`](DONE.md). The
> headline claim is **false and has been since 2026-08-27**: measured against
> Cloudflare (not read off the log), main serves version
> `2ee0da31-c2c2-4e0a-9065-767c629fd0b2` and friend
> `3abcb1de-de22-4ab4-af00-1daa72c6a039` at 100%, and `603d2a2` — the commit
> that wrote the rung — is an ancestor of both. ⚠️ Its residual *"deployed is
> not verified"* thread came with it and is **not closed**: see that entry for
> why no probe from outside can settle it (the route answers **404 to
> everything without `DONOR_TOKEN`, by design**).

> ✂️ **2026-09-02:** *"A research run must SAY what the free ladder found and
> skipped"* moved WHOLE to [`DONE.md`](DONE.md) — `result_json.free` is
> persisted (no migration) and rendered per run on `/queue`. The standing
> "the free rungs can never assert 'none'" limit is now
> [`info/free-details-ladder.md`](info/free-details-ladder.md) §7.

> ✂️ **2026-08-31:** the *"OWNER: confirm these 2 cross-instance near-misses"*
> section moved WHOLE to [`DONE.md`](DONE.md) — Q1 was applied 2026-08-26, and
> Q2 (*Keepers of the Light* / Broken Prophecies) was un-pinned by the owner's
> physical check (*"ITS BOOK 1"*): padhard #489 retitled, printed form "1" set,
> old title kept as alias, batch `owner-2026-08-31-broken-prophecies`.

## ☐ OWNER ACTION — custody gaps: THREE main-instance secrets are live with no readable master (2026-08-26)

⚠️ **NOT re-verified by the 2026-09-05 docs audit, deliberately** — checking
would mean reading `.dev.vars`, which agents may not open. The three names and
the closing steps below are unchanged since 2026-08-26 and only the owner can
act on them.

🔴 **Two of these are NEW, and they falsify a row in the 2026-08-26 secrets
review.** That review recorded them as *"master: library `.dev.vars` (file
exists; contents unopened)"* — a statement about the FILE, which its own header
was honest about. Parsing the file for NAMES (never values) during the 1Password
import measured the contents for the first time:

| Secret | Live on | In `.dev.vars` | Pair / master |
|---|---|---|---|
| `ESTATE_APP_TOKEN_LIBRARY` | main | 🔴 **absent** | `estate-auth` is the VERIFIER — a re-mint sets the verifier first, then main |
| `INDEX_PUSH_TOKEN` | main | 🔴 **absent** | `catalog-index` holds it as `INDEX_PUSH_TOKEN_LIBRARY` — verifier first |
| `AUDIOBOOK_MAPPING_TOKEN` | main + friend | 🔴 **absent** | master is `audiobook_catalog/.env` `LIBRARY_MAPPING_TOKEN` — a COPY exists, it just is not here |

⚠️ **The vault does not close these and cannot.** 1Password became the master on
2026-08-26 for the 13 keys `.dev.vars` actually held; a vault cannot hold a value
nothing on this machine can read. All three print `skip (not set locally)` on a
dry run **from either source**, so `secrets:push:both` cannot rotate them.

**What would close each:**
- `AUDIOBOOK_MAPPING_TOKEN` — cheapest: copy the existing value from
  `audiobook_catalog/.env` `LIBRARY_MAPPING_TOKEN` into the vault as item
  `AUDIOBOOK_MAPPING_TOKEN`, regenerate the template, done. No rotation, no
  downtime. ⚠️ It is `SHARED_OPT_IN` (route-ENABLING), so a push to friend needs
  `--enable`; both her routes are already live and the flag does not turn them off.
- `ESTATE_APP_TOKEN_LIBRARY` and `INDEX_PUSH_TOKEN` — no copy exists anywhere, so
  each is a **mint-and-set-both-sides** operation: `openssl rand -hex 32` into the
  vault, set the VERIFIER first (`estate-auth`, `catalog-index`), then main, then
  verify the gated route. One at a time; a half-pushed pair is a silent 401/403/404.

## ☑ BUILT + DEPLOYED TO BOTH 2026-08-24 — ☐ OWNER REVIEW of three surfaces nobody has looked at with their own eyes, plus one owner-run sweep

Both 2026-08-24 branches are **merged, deployed and live on both instances**
— measured 2026-08-31 and again 2026-09-02 — and each moved WHOLE to
[`DONE.md`](DONE.md) on 2026-09-02. ⚠️ **This item is the part that did NOT
land with them: nobody has confirmed any of it in a browser.** Shipped is not
verified, and the two are tracked separately, per item.

| ☐ | Look at | What should be true |
|---|---|---|
| ☐ | <https://library.heygabi.ai/work/493> | *.hack//Another Birth Vol 2* reads **Owned — Paperback**. This is the live proof of the copy-driven shelf: 1 owned copy, 1 paperback edition, **no `edition_id` link** — it used to read *"Paperback — Wanted"* |
| ☐ | <https://library.heygabi.ai/work/269> | the second shelf case the build named |
| ☐ | <https://library.heygabi.ai/collection> | the **Type** filter is multi-select — hardcover / leatherbound / paperback / mass_market / ebook / audiobook, each tickable, OR-ed. Ticking **Hardcover** must also match a **leatherbound** copy (leather ⊂ hardcover in the data), while **Leatherbound** stays its own box |

🔴 **One owner ACTION is still outstanding, not just a look** — it is steps
2 and 3 of the special-editions go-live, and **no record of a run was ever
found**:

```bash
node scripts/sweep-special-editions.mjs --remote            # main, DRY RUN — read the plan
node scripts/sweep-special-editions.mjs --remote --friend   # padhard, DRY RUN
node scripts/sweep-special-editions.mjs --remote --commit   # + --friend, once the plan looks right
```

It maps rows whose **prose** says leather / sprayed / slipcase onto the real
columns migration `0430` added, and proposes `format → hardcover` for a
leatherbound copy sitting on a non-hardcover edition. ⚠️ **Its dry-run count
has never been measured** — the owner gets it from the first command. Until it
runs, badges on un-swept rows come from the **prose fallback**, which still
works; the sweep is what makes them read the columns.

⚠️ **Nothing here is blocked and nothing is broken.** Both features are live;
this is the confirmation half of *shipped ≠ verified*, and it needs a signed-in
human — which is why no session can close it.


> ✂️ **2026-09-02:** *"Retire `docs/HANDOFF.md` — a competing living doc the
> standard forbids"* moved WHOLE to [`DONE.md`](DONE.md) — done in one commit:
> five cited facts to [`info/decisions.md`](info/decisions.md), **31** inbound
> references repaired (the item's table said 18 and undercounted — it missed
> `README.md`, two migrations, `ExportPage.tsx`, two `scripts/` headers and
> `check-clean.mjs`), husk to [`archive/HANDOFF.md`](archive/HANDOFF.md) with a
> dated banner. `grep -rn HANDOFF` now returns **no live pointer** — only the
> husk, the two archives, and eight tombstones that say it is retired.


> ✂️ **2026-09-02:** *"Format fix — scan-time toggle + GABI confirmation
> (Kiro, queued 2026-08-22)"* moved WHOLE to [`DONE.md`](DONE.md) — built and
> shipped `57d8211`. The toggle is on `/add`; the confirmation is free (Open
> Library's `physical_format`, never a paid rung); no migration.
> ⚠️ Its entry names three readings taken CONSERVATIVELY where Kiro's wording
> was ambiguous — read them there before assuming what "auto-open persistence"
> was taken to mean.

## ☑ OWNER FEATURE REQUESTS — all three SHIPPED (OR-1, OR-2, OR-3) — ☐ owner review of OR-2 — written by him directly into this file, 2026-08-23

> He added these himself, with the note *"This was added by the user not the Ai.
> Please apply formatting and rules to these request"* and *"always ask more
> details if needed"*. Formatted here, verbatim meaning preserved, with the open
> questions named rather than guessed. ⚠️ **His original text was lost once
> already** — see the encoding incident in [`info/gotchas.md`](info/gotchas.md).

### ~~OR-1~~ ✅ SHIPPED 2026-08-23/24 AND LIVE ON BOTH INSTANCES — the whole record is in [`DONE.md`](DONE.md)

> ✂️ **2026-09-02:** this section was a **stale duplicate**. `DONE.md`'s own
> OR-1 entry opens *"Moved here whole from `TODO.md`"* — and then the copy here
> was never cut, so one ask had two homes for ten days and the one people read
> first was the one that said it was unbuilt. Removed rather than badged, per
> the done-items-get-moved-not-badged rule; the ask, his three answers, and the
> design are all in [`DONE.md`](DONE.md), unedited.
>
> `copy.person_user_id` + `copy.person_name` (migration `0400`), the
> `editCatalog`-gated `GET /api/members` autocomplete, the one redaction rule in
> `apps/worker/src/lib/copy-person.ts`, sold-as-tombstone via `NOT_ONLY_SOLD`,
> and *"Books with you"* on the TBR page. **Measured 2026-09-02:** migrations
> list answers *"No migrations to apply!"* on **both** `library-catalog` and
> `library-catalog-2nd`, and `GET /api/members` answers **401** (not 404) on
> `library.heygabi.ai` **and** `padhard.heygabi.ai` — the route exists on both,
> which is what settles that the deploy carried it.
>
> ⚠️ **What is still NOT verified is the same thing DONE.md's entry named:
> nobody has exercised the three CALLER CLASSES against a live instance.** The
> redaction is unit-tested only, because `wrangler dev`'s bypass signs in as a
> single owner — so "an editor sees the name", "the linked person sees their own
> row" and "everybody else sees only the status word" have been proven in tests
> and never in production. That needs a signed-in human on each side, and it is
> the one thing left. **His standing answers, for whoever does it:** live join
> (the card shows the member's CURRENT display name), owner **+ the linked
> person** (not owner-only), and sold keeps the row.

### ☑ OR-2 — BUILT 2026-08-23 AND DEPLOYED TO BOTH INSTANCES — ☐ owner review

> *"ability to search a catalog for duplicates with a filter, we have this
> filter in boardgame catalog so lets mimic it from there instead of
> redesigning the wheel"*

🔴 **Corrected 2026-09-05 (AUD-library) — THIS ASK WAS BUILT TWELVE DAYS AGO
AND THIS ENTRY STILL READ AS UNSTARTED.** It is the most expensive kind of
stale: an owner request that looks unbuilt gets re-planned, re-estimated and
possibly re-built. His words above are untouched; everything below the rule is
what was measured today.

**How it was verified, cheapest instrument first:**

| Instrument | Reading |
|---|---|
| `git log` | commit **`00a1891`**, *"duplicates: find the same WORK recorded twice, mirroring the board-game filter"*, **2026-08-23 20:33 -0700** |
| branch | `feature/duplicate-finder` is **merged into `main`** (`git branch --merged main`); no branch in this repo is unmerged today |
| shipped? | `git merge-base --is-ancestor 00a1891 accc96b8` → **yes** — it is an ancestor of the latest deploy pair in `docs/deploys.log` (`2026-09-04T17:06Z`, MAIN `005a4e48` / friend `6d6e74de`) |
| code | `packages/core/src/duplicates.ts` (leaf, no I/O), `apps/web/src/lib/duplicates-view.ts`, the `?duplicates=1` flag in `apps/web/src/router.tsx:475`, and worker route `GET /collection/duplicates` in `apps/worker/src/routes/catalog.ts:370` behind `requireCapability('read')` |
| **live, BOTH instances** | `GET /api/collection/duplicates` answers **401 `{"error":"unauthenticated"}`** on `library.heygabi.ai` **and** `padhard.heygabi.ai` (2026-09-05 20:18Z) — a 401 rather than a 404 is what proves the route is deployed on each, the same instrument OR-1 used |

**The open question in this entry was also answered, by him, at ask time.**
`duplicates.ts`'s own header records it verbatim: *"duplicates = the same WORK
recorded twice"* — so it finds two ROWS for one book, not two copies of one
book. ⚠️ **That is a deliberate divergence from the board-game filter he told
us to mimic, and the header argues it at length:** there `duplicates=1` means
`HAVING SUM(quantity) > 1`, a COPY question, which is right for games and wrong
for books — two copies of a book is an ordinary holding, and this catalog
already answers that question with `ownedMoreThanOnce` and the `×2` card mark.
The address-bar spelling and the `read` capability were kept identical.

☐ **OWNER REVIEW — the only thing left.** Open
<https://library.heygabi.ai/collection?duplicates=1> and
<https://padhard.heygabi.ai/collection?duplicates=1>. Confirm the divergence
above is what he wanted: it lists **the same book entered twice** (e.g.
*Firefight* arriving once as `Firefight` and once as
`Firefight (The Reckoners, Book 2)`), and it does **not** flag a book he simply
owns two copies of.

⚠️ **NOT verified by this audit:** anything rendered — the page needs a
sign-in, so no session has seen the list, its count chip, or its wording.

### ~~OR-3~~ ✅ BUILT AND VERIFIED BY LIVE USE — moved to [`DONE.md`](DONE.md) 2026-09-01

`pause_mode` (`all`|`manual_only`) shipped 2026-08-23 in
`audiobook_catalog/app/core/ingest_control.py`, and the card's choice was
**proven by the owner using it**: the 2026-09-01 08:00 ingest log carries a
refusal reading *"paused by the dashboard — the scheduled 12am-8am window may
continue, but this is a manual start (set by estate-ops:…)"* — a `manual_only`
pause he set himself. Whole record in DONE.md.

---

> ✂️ **2026-09-06 (W13-LIB):** *"UNBUILT — the EBOOK library’s half of
> “say 2”"* moved **WHOLE** to `bookbuddy/audiobook_catalog/docs/TODO.md`, the
> repo that owns both files it names — on the section’s own instruction
> (*"Move it to that repo’s TODO when it is picked up"*). ⚠️ **That tree is
> GITIGNORED**, so the move is on disk there and has no commit; this line is
> the only pointer, and the design notes are not duplicated here.

> ✂️ **2026-09-06 (W13-LIB):** *"The audiobook link build — 1 of 2 parts
> left: part A, the sweep becomes pipeline STEP 11"* moved **WHOLE** to
> [`DONE.md`](DONE.md). 🔴 **Part A was already BUILT — on 2026-08-23, in the
> repo that owns it** — `bookbuddy/audiobook_catalog/docs/TODO.md:395-424`,
> which records STEP 11 *"Link sibling catalogues"* on **both cycle paths** and,
> since 2026-08-25, sweeping **both library instances**. This section had been
> describing it as unbuilt for a fortnight.

## ❓ Covers for the SECOND instance — 1 of 3 pieces left and it is an OWNER COST DECISION: put `cover` in the details queue? (owner ask 2026-08-22)

**The decision, on one line:** `cover` is an explicit entry in `REFUSED_FIELDS`
(`packages/core/src/gaps.ts`, reasoned *"research cannot make a JPEG"*).
`findCover` disproves that reason. Un-refusing it makes **every** details run
able to spend the ~6¢ paid rung — a cost choice, not a code choice. ✅ Verified
2026-09-05: `cover` is still in `REFUSED_FIELDS`, so nothing has been decided.
Pieces 1 and 2 are DONE (see below); this is the whole remainder.

> *"we need a way to get covers, can we have missing details fill in covers or
> have a button on each book page to find covers with llm or something"*

⚠️ **Piece 1 of the three below is DONE (2026-08-22 and 2026-08-23). Pieces 2
and 3 are not started, which is why this entry is still here.** The numbers in
this section were re-measured **2026-08-23 21:45 Phoenix**; the durable record
lives in [`info/covers-and-series.md`](info/covers-and-series.md) §0/§0.1/§0.2
and that file, not this one, owns the figures.

| Instance | Works | Cover needed | Broken stored covers |
|---|---|---|---|
| `library-catalog` (library.heygabi.ai) | 493 | **4** — 2 blank + 2 `standin` | **0 of 490** — ⚠️ measured 20:30, not re-run |
| `library-catalog-2nd` (padhard.heygabi.ai) | 532 | **15** — 13 blank + 2 `standin` (was 17) | **1 of 519** (work 356, a 503) |

**What the 2026-08-23 sweeps did.** `--standins` was added so the sweep asks the
app's own `coverNeeded` question instead of `cover_url IS NULL`; all **17**
padhard stand-ins closed on the **free** rungs for **$0.00**, and the paid rung
wrote **2** on main for **12.43c of tokens** (4 calls, one aborted). Three
writes were then reverted to `standin` after *looking at the images* — see
§0.1 and **KI-6**.

Later the same evening the paid rung was pointed at padhard's 15 blanks on the
**owner's** key via `--llm-key-from=main` (§0.2): **2 written, 1 held for him,
81.65c of tokens over 30 calls**, and the entry moved WHOLE to
[`DONE.md`](DONE.md). ⚠️ Two of those 30 calls bought nothing anybody kept —
`--llm` spends on the dry pass as well, and the dry pass is not a preview.

<details><summary>The 2026-08-22 figures this replaced</summary>

| Instance | Works | Cover needed | Broken stored covers |
|---|---|---|---|
| `library-catalog` | 452 | **0** | **0 of 452** |
| `library-catalog-2nd` | 369 | **47** — 40 blank + 7 `standin` | not measurable |

</details>

⚠️ **The main library is fine. The gap is entirely padhard, and it is NEW
DATA, not a regression.** Grouped by `created_at`: every row created on or
before 2026-08-19 (76 works) has a cover; the 293 works added **2026-08-22 and
2026-08-23 UTC** brought all 40 of the blanks. `audiobook_catalog/docs/TODO.md`'s
2026-08-21 line *"Padhard cover audit — all fixed"* was true when written and is
stale now — the shelf kept being loaded after the sweep.

### 🔴 The root cause is a tooling gap, and it is one line

**`scripts/lib/d1.mjs` line 32 hardcodes `const DB_NAME = 'library-catalog'`.**
Every backfill script imports `query`/`execute` from there, so
`backfill-missing-covers.mjs` — the whole free ISBN ladder — **cannot be pointed
at the second instance at all.** There is no flag for it. That is why padhard's
new rows have never met the ladder.

⚠️ **And `check-cover-health.mjs --friend` is misleading in the same way:** it
switches the *fetch base* to `padhard.heygabi.ai` but still reads its rows from
the MAIN database. It has never audited a padhard row. Do not read a clean run
of it as evidence about the second instance.

### What already exists, so nobody rebuilds it

- **The free ladder** — `backfill-missing-covers.mjs`: Open Library → Google
  Books (the rung that actually earns its place) → Bookcover API, every URL put
  through `verifyCoverUrl` before it is stored.
- **The paid LLM rung** — `packages/research/src/covers.ts`, `findCover()`:
  Claude + web search, structured `{found,url,source,confidence,note}`, ~6c a
  book, opt-in behind `--llm`. It returns an **unverified claim**; the caller
  must fetch it. Wired into the backfill **and**, since `2fadc19` (2026-08-24),
  into `POST /api/works/:id/cover/find` and the **"Search the web for a cover"**
  button — see item 2 below. (⚠️ This line said *"not wired to any route or
  button"* until 2026-08-25, four lines above the item recording that it was:
  review finding F20, one fact with two homes, already disagreeing.)
- **The manual paths** — `CoverPanel.tsx` + `routes/covers.ts`: link a URL,
  mark a stand-in, upload (501, no `COVERS` bucket bound), and `CoverSwap`'s
  "choose from known covers" picker.

### The three pieces of work, cheapest first

1. ~~**~30 min — teach `scripts/lib/d1.mjs` a `--friend` target**~~ — **DONE.**
   `dbName({remote, friend})` landed 2026-08-22 (`4a52589`), and
   `check-cover-health.mjs` was fixed in the same commit. 2026-08-23 added the
   `--standins` target set, made `--llm` read the key of the **instance** it is
   pointed at, and stopped it auto-writing low-confidence proposals. Both
   instances have been swept with `--commit`.
2. ~~**~1–2 h — the button on the book page.**~~ **DONE 2026-08-24** (owner:
   *"turn on cover search"*), shipped `2fadc19`, deployed both instances.
   `POST /api/works/:id/cover/find` in `routes/covers.ts` → `findCover` →
   `verifyCoverUrl` → propose (no store). `RequestCovers` grows a **"Search the
   web for a cover"** button beside "Choose from known covers", gated on
   **`runResearch`**, a `window.confirm` before each ~6¢ search, the proposal
   shown with its `confidence`/`note`/`source` and a **"Use this cover"** that
   applies through the verified `setCover` — no auto-apply, because *nothing in
   this system ever revisits a cover column*. Whole record in [`DONE.md`](DONE.md).
   ⚠️ Passing a work's edition ISBN to `findCover` for disambiguation is a later
   refinement (it passes `isbn: null` today; the target rows are ISBN-less anyway).
3. **The details queue — DECIDE, do not just build.** `cover` is currently an
   explicit entry in `REFUSED_FIELDS` (`packages/core/src/gaps.ts`), reasoned
   *"Research cannot make a JPEG"*. `findCover` post-dates that reason and
   disproves it — research cannot make a JPEG but it can find one. Un-refusing
   it means adding `cover` to `DETAIL_FIELDS`, which makes every details run
   able to spend the 6c rung. ⚠️ That is a **cost** decision for the owner, not
   a code decision.

**Verify:** the SQL in [`info/covers-and-series.md`](info/covers-and-series.md)
§0 — the four-column one, **not** `COUNT(*) WHERE cover_url IS NULL`, which is
not the question the app asks. Then `check-cover-health.mjs --friend --remote`.
⚠️ Neither is evidence about placeholders; **KI-6** says why and what is.

### 🧾 Named residue — what is left and what would settle it

| | Work | State | What would settle it |
|---|---|---|---|
| main | 511 *Beauty X Beast*, 512 *Rob X Punzel* | blank; free rungs and the LLM both found nothing | Mountaindale Press's own store has these — the publisher-page rung sketched in KI-6's neighbour, or a hand-linked URL |
| main | 513 *Snow X Dwight* | blank; LLM proposed the publisher's `og:image` at **low confidence** and it was correctly NOT written | Owner opens `https://www.mountaindalepress.store/cdn/shop/files/00_600x.png?v=1767642347` and presses Use, or rejects it. The model's doubt is only whether that file is the flat jacket or a 3D mockup |
| main | ~~516 *Sanctuary (Yuumei)*~~ | ✅ **CLOSED — re-measured 2026-09-06: `cover_status` is `ok`.** `change_log` row **1593** records `"standin"` → `"ok"` at **2026-08-24 22:44:43**, `changed_how = 'human'`, `changed_by = 1`, with **no `coverUrl` row beside it** — the owner looked at the 3D product photo and accepted it (0040: `'ok'` means a person looked). | ✅ **BOTH HALVES CLOSED.** ~~⚠️ The row's other half is live and is now **KI-17**: ed#670 is one of **four art books** the ISBN guard refuses on the word *"Collector's"*.~~ **SETTLED 2026-09-06 — the owner looked and answered *"No ISBN"***, so the guard's refusal is now the right outcome rather than a mis-handling, and `isbn13 IS NULL` on ed#670–673 is a recorded fact. **Nothing was written**: re-measured that day, the four rows are unchanged on `library-catalog`, do **not exist** on `library-catalog-2nd`, and are still refused at guard 1b by the only script that could fill them. See [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md) KI-17's SETTLED banner — ⚠️ it also records the one thing still true (the refusal rests on a WORD, so narrowing the list re-exposes them; a `note` typed on the edit page is the durable fix) |
| padhard | 113 *Summer in the City* | `standin` — the Google placeholder, **KI-6** | Any real cover; the ISBN rungs had nothing |
| padhard | 268 *The Villa* | `standin` — right book, **German** edition jacket | The English Berkley jacket, or the owner deciding the German one is fine |
| padhard | 435 *Risky Business* | blank; LLM proposed a **blog-hosted** image at **low confidence**, correctly NOT written | Owner opens <https://padhard.heygabi.ai/works/435> and presses Use, or rejects it. The model's doubt is provenance, not the book — the aspect ratio is a cover's |
| padhard | 13 blank works | free rungs exhausted; **paid rung run 2026-08-23 on the owner's key** and it found nothing for these 13 | A publisher-page rung, or hand-linked URLs. ⚠️ Re-running the paid rung will re-bill ~40c and, on the evidence, mostly return the same nothing — see the non-determinism note in [`DONE.md`](DONE.md) |
| padhard | ~~199 *Foxy Tales*~~ | ✅ **CLOSED — re-measured 2026-09-05:** the stored URL is now `._SY475_`, fetching **200 / 34,579 bytes**. Not 50 pixels any more | — |
| padhard | 356 *Evocation* | stored Open Library cover redirects to an archive.org object answering **503** on 3 probes. ✅ **Re-probed 2026-09-05: still 503** — two 302s then `503 Service Unavailable`, so this row is unchanged and correct | Wait and re-run `check-cover-health.mjs --friend --remote`. Not cleared: a dead URL may be an outage, and blanking it loses where the cover came from |

## ☑ NOTHING TO BUILD — padhard's details queue is 2, and BOTH are named residue no lookup will close — ☐ needs a signed-in human at <https://padhard.heygabi.ai/queue>

> Owner, 2026-08-23: *"padhard shows 4 missing details"*.

**Measured 2026-08-23 20:15 Phoenix** by reproducing `listWorksNeedingDetails`
against `library-catalog-2nd --remote` — the DECISION imported from
`@lc/core` (`detailGaps` / `detailAsks` / `unaskedGaps`), never re-expressed as
SQL, for the reason that function's own header gives.

⚠️ **It is 2, not 4, and the difference is not a disagreement.** A person
(user 2) pressed the bulk runner at **02:00 UTC**, firing 12 lookups over four
minutes across works 513–531; those closed. The queue is loaded live and moves
by the hour.

| Work | Title / author | Open fields | Already ASKED? | Fate |
|---|---|---|---|---|
| **490** | *The Ex Hex Duo* — Killian McRae | `series`, `description` | ✅ all three asks, run **#645**, `done` 17:17 UTC | 🔴 residue |
| **468** | *Veil of Darkness* — Rachael Reese | `series`, `description` | ✅ all three asks, run **#685**, `done` 17:33 UTC | 🔴 residue |

Both runs finished cleanly with `proposed: 0` — the model looked and **could not
identify the book**, in its own words:

> *"Killian McRae wrote the 'All My Exes Die From Hexes' series and a
> complete-series bind-up titled **'The Ex Hex'**, but I could not find any
> listing for a title 'The Ex Hex Duo'."*

> *"Searches for 'Veil of Darkness' by Rachael Reese returned only unrelated
> books of the same title by other authors… 'Veil of Darkness' is a very common
> title, [so] matching any of these would risk attaching another book's details."*

### ⚠️ Nothing automatic will touch these again, and that is CORRECT

- **The `7 * * * *` cron will not.** `planSweep` filters on
  `unaskedGaps(missing, asked).length > 0`; both are empty. Verified the cron is
  otherwise alive: 61 CRON-triggered details runs, most recently work 512 at
  **01:08 UTC**, one book an hour.
- **"Look up all" on `/queue` will not.** `outstandingWorks` applies the same
  `unaskedGaps` rule, so the button will offer **0 books** and each row will
  carry its *"research looked and could not identify this"* sentence.
- **`scripts/research-queue.mjs` WOULD** — it selects on `gapsFor`, which is
  `missing`, not unasked — and it should not be pointed at these. It would buy
  the same nothing twice. ⚠️ **Its key blindness is FIXED** (2026-08-23, moved to
  [`DONE.md`](DONE.md)): it now reads `ANTHROPIC_API_KEY_FRIEND_SAM` under
  `--friend`, names the key, and refuses to fall back. It was worse than
  recorded here — `--friend` was parsed and then dropped, so the run would have
  mirrored MAIN as well as billing the wrong key. **Still do not point it at
  these two.** The instance question is settled; the buy-the-same-nothing-twice
  question is not.

### 🧾 What would settle each

| Work | Settles it |
|---|---|
| **490** *The Ex Hex Duo* | 🎯 **Retitle it** — still the cheapest fix that needs no deploy: correcting the title to **"The Ex Hex"** (which the model *did* find, as McRae's complete-series bind-up) makes it askable again and it will almost certainly close on the next tick. ⚠️ **As of 2026-08-24 there is now a second path:** the alias-aware retry is BUILT (branch `feature/alias-aware-research`, see [`DONE.md`](DONE.md)) — once that deploys, the existing `work_alias` "The Ex Hex" itself re-opens the question, no retitle needed. It re-opens a *paid* question, so the owner runs it |
| **468** *Veil of Darkness* | A person supplies the series/description by hand, or records a `gap_verdict` of `unknown`. The title is too common for research to disambiguate, which is exactly what the run reported |

Neither needs money and neither needs a deploy. Both need a signed-in human at
<https://padhard.heygabi.ai/queue>.

## ☐ The two live-route checks on the free ladder — ⚠️ BOTH need a SIGNED-IN HUMAN; an agent measured as far as it can and got 401

~~**Verify, once the branch is deployed:** work 514 shows its audiobook and its
series on <https://library.heygabi.ai/works/514>, and a "look up" on a book the
audiobook catalog holds reports a free rung as the source rather than an LLM run.~~

🔴 **Attempted 2026-09-07 10:45 Phoenix and NEITHER can be closed by an agent.**
Measured, with the instrument named each time:

| What was read | Result |
|---|---|
| `GET https://library.heygabi.ai/api/works/514` | **401** `unauthenticated` — `requireCapability('read')` at `apps/worker/src/routes/catalog.ts:462`. The worded refusal is correct and names the fix |
| `GET https://library.heygabi.ai/works/514` **and** `/work/514` | **200**, both **4,516 bytes**, **zero** occurrences of `Elantris`. It is the SPA shell; the HTML carries no work data, so page-fetching is not a way round the 401 |

✅ **What IS measured, from production `library-catalog` (2026-09-07 10:45), is
the DATA the route would serve — not the route:** work 514 `title` *Elantris*,
`series` **NULL**, `series_index_sort` **NULL**, `series_index_display`
**NULL**; two `audiobook_edition_holding` rows, **both `stale_at` NULL, both
`matched_via` `exact`** —

| `audio_key` | `series` | `index_display` |
|---|---|---|
| `Elantris` | NULL | NULL |
| `Elantris - Tenth Anniversary Special Edition` | `Elantris` | `1` |

⚠️ **So "shows its audiobook" is answered and "shows its series" is NOT, and the
difference is a real one, not a rendering detail.** The audiobook link is
present twice over. The *work* still has no series of its own — the only
`Elantris`/`1` in the database sits on the audio edition, and
`WorkPage.tsx:343-344` hands both `audiobookHolding` and `audioEditions` to
`OnYourShelf`, so what the page draws from that row is a **code read, not a
measurement**. Nobody has looked at the rendered page.

**What would close each — one signed-in visit each:**

1. Open <https://library.heygabi.ai/works/514> signed in and say whether the
   series reads beside the audio edition. (If it does not, that is a finding
   about the work row, not about the sweep.)
2. Run a "look up" on a book the audiobook catalog holds and confirm the source
   is a free rung, not an LLM run.

> ✂️ **2026-08-31:** the three ✅ sections that sat here (GABI unification — all
> phases deployed 2026-08-21; three feature branches — all merged 2026-08-21;
> ISBN backfill — complete 2026-08-21) moved WHOLE to [`DONE.md`](DONE.md), per
> the done-items-get-moved-not-badged rule.
>
> ✂️ **2026-09-07:** and so did *"Audiobook links after a bulk import, and TWO
> audio editions"*, which sat immediately above — its item 1 (re-run the link
> sweep) was run on both instances that day and changed nothing, and items 2 and
> 3 had been carrying ✅ badges in this file for a fortnight. What remains above
> is only the part that did **not** close: the two live-route checks that were
> that section's footer.

## ⏸ DEFERRED BY OWNER 2026-08-17 — 🧰 Tech debt (7 items)

> **His deferral, verbatim, 2026-08-17:** *"all tech debt stuff move in to there
> so we can handle tech debt stuff later"* — the whole section is deferred by
> him, not parked by a session, so nothing in it goes on an UNBUILT list until
> he says otherwise.

Nothing here is urgent, broken, or user-visible; each is a deliberate
"later". An item leaves by being fixed (→ DONE.md) or by being promoted to
real work. New debt goes HERE, never scattered.

- **Revoke the stale broad Cloudflare user token** — "Edit Cloudflare
  Workers" (issued Aug 14, Admin Read&Write on ALL R2 buckets, visible on
  the R2 API-tokens page) predates today's scoped tokens and nothing known
  uses it. Revoke from the dashboard. Its sibling "Edit Cloudflare Workers
  2" (Aug 17) IS the live CI-deploy token — keep, but it's broader than CI
  needs; narrowing = mint scoped replacement + `gh secret set` ×3 repos.
- **Let the donor donate the PRINTED volume number too** — `routes/donor.ts`
  hands out `seriesIndex` as the sort position only, refusing
  `series_index_display` because "the caller's copy of the book has its own
  cover". That refusal is now the odd one out: since 2026-08-19 both machines
  that WRITE the column derive it (`seriesIndexDisplayFrom`), and the main
  catalog holds 81 hand-quoted forms (`Volume 07`, `Book 1`) that are strictly
  better than a derivation and are currently not offered. Cheap: one field in
  `donorDetailsFor`, one in `detailFindings`. Left undone because it needs a
  key wider than `DetailField` and buys nothing the derivation does not
  already close — quality, not convergence.
- **audiobook `scripts/` not linted in CI** — the lint workflow covers `app
  tests` only; `build_ebook_manifest.py` carries a pre-existing C901 on
  `extract_epub_cover`. Add scripts/ to the lint matrix + fix or waive C901.
- **The cp1252 ⚠️-in-print class** — three incidents in two days (smoke
  script, club smoke, uploader): an emoji in a `print()` crashes any run
  whose console is cp1252, always BETWEEN setup and cleanup. Mechanical fix
  candidates: set `PYTHONIOENCODING=utf-8` in the pipeline .bat/task env
  globally, or a repo lint rule banning non-ASCII in print strings.
- **CSP `frame-src` asymmetry on apex** — `/universes` + `/status` don't
  name `auth.heygabi.ai` while `/`, `/admin`, `/series` do (series-page
  agent's XS flag, catalog-platform TODO). Measure whether anything breaks
  before touching; may be a no-op.
- **`dl_ebooks` column is dead but standing** — deprecated-unused by
  migration 0010's comment; it still holds 1s from its one-day life, and
  re-adding it to `COLS` would resurrect ghost grants. Debt = decide someday
  whether to zero the values; the guard comment is the current protection.
- **The TBR legacy display-name fallback** ⚠️ **UPDATED 2026-08-18: the prod
  migration is APPLIED (181/181) and the owner has DECIDED the last 53** —
  reassign them to another household account, skipping duplicates. The tool
  (`audiobook_catalog/scripts/reassign_tbr_owner.py`) is dry-run verified (53 to
  carry, **0 duplicates**) but ⚠️ **the run is blocked by the operating
  environment's permission classifier** and was not forced. Until it runs the
  count stays **53, not 0**, so everything below is still load-bearing. When it
  does run, removing the fallback is a **separate pass with its own test
  sweep**. Original note follows. (added 2026-08-18 with the account
  migration, `info/tbr.md` §8). `legacyReadingListDocId`, the `legacyDocId`
  field on `/api/tbr/:workId/keys`, the fallback read in `Tbr.tsx` and the
  uid-less branch of `ownsTbrDoc` all exist for **53 documents** belonging to
  a retired v1 passphrase account with no Firebase uid. ⚠️ **REMOVAL
  CONDITION IS A NUMBER, not a judgement call:** run
  `python scripts/migrate_tbr_to_uid.py --report` in `audiobook_catalog` and
  delete all four when *uid-less documents remaining* prints **0**. It cannot
  reach 0 while that account's documents exist, so the real question is
  whether the owner wants them reassigned or deleted — **an owner decision,
  not a cleanup.**

## ☐ Owner asks 2026-08-16 late evening — status board (MIXED: 4 owner reviews/actions, 2 unbuilt phases, 2 owner decisions, 1 deferred — read the bullets, not this heading)

### Third wave (2026-08-17 morning)
- **🤖 GABI, the conversational fixer — PHASE 0 SHIPPED; DISCORD IS NEXT.**
  Phase 0 (read-only) is built, deployed to both instances and archived whole in
  [`DONE.md`](DONE.md); the living record is
  [`info/gabi-fixer-design.md`](info/gabi-fixer-design.md) (§9 = what is and is
  not built, §13 = the file map, §7.4 = measured costs). What is still moving:
  - ⚠️ **HER FIRST CONVERSATION NEEDS HER EYES.** The panel is live on
    `padhard.heygabi.ai` (top bar, speech-bubble icon beside the search and the
    cog) and the posture and route were verified from outside — but every
    measured conversation so far ran against the MAIN catalog's data on the
    OWNER'S key through the dev worker. Nobody has talked to GABI on her site,
    on her key, about her books. That is the acceptance test.
  - ⚠️ **THE MEMORY'S ACCEPTANCE TEST IS THE SAME SHAPE, AND ALSO UNRUN.**
    Panel v2 shipped 2026-08-18 to both instances — the panel now uses GABI's
    conversation substrate, shared with Discord
    ([`info/gabi-panel-v2.md`](info/gabi-panel-v2.md)). Everything below the
    model call is proven by tests and by direct SQL against both databases;
    **nobody has held a real conversation, closed the tab, come back inside
    half an hour and seen her continue it.** Script:
    1. <https://library.heygabi.ai> (or `padhard.heygabi.ai`) → speech bubble →
       ask *"what do we know about Unsouled?"* and let her answer.
    2. **Close the tab.** Open a new one, same site, same account, within
       30 minutes. Ask *"and what was the last thing I asked you?"*
    3. Expected: she answers from the earlier exchange, and the panel shows
       *"Picking up where you left off — GABI still has the last 2 things said
       here…"* above the answer.
    4. Wait past 30 minutes and repeat step 2. Expected: she does **not**
       remember, and the line does not appear.
    ⚠️ Step 4 is the half that is easy to skip and the one that proves the
    privacy posture rather than the feature.
  - **💬 Discord DM is the NEXT phase** (owner, 2026-08-17: *"we can do
    discord right after"*) — promoted ahead of the write phases. Two of the
    three parts already exist and are front-end-agnostic (`GABI_TOOLS`, the turn
    route); what a Discord surface must write is its own EXECUTOR. ⚠️ Design
    §10.2's four blockers are unchanged and none was solved by phase 0 — start at
    shape **(b)**, propose-and-deep-link, which needs none of them.
  - **Then phases 1–3** — the write slice (`research_book`, blank-only
    `set_book_details`, `undo_changes`), covers, small batches. ⚠️ Each needs
    what phase 0 deliberately does NOT have: the confirm lane (§6), the
    provenance stamp (§5.2, `changed_how` + a `gabi:<conversationId>` note), and
    the manifest UI. All the policy is settled (§12, answered) — none of it is
    implemented.
  - 🧑 **Owner action, the one open §12 row:** confirm Samantha's Anthropic key
    sits in a **capped workspace**. It is the backstop behind the turn ceiling,
    it is one dashboard move at platform.claude.com, and it is also on the tech
    debt list above. Everything else in §12 is answered.
    - ⚠️ **That cap is not hypothetical — IT HAS ALREADY FIRED.** Her key hit
      its monthly limit on 2026-08-17 and `research_run` 5 and 6 on
      `library-catalog-2nd` failed with *"You have reached your specified API
      usage limits. You will regain access on 2026-09-01."* The wording defect
      that exposed is fixed and archived in [`DONE.md`](DONE.md); the
      **allowance itself is untouched**, so lookups on her instance stay dead
      until 1 September unless someone raises it. Evidence the backstop works —
      and a decision the owner has to make, not a bug to fix.

### 👁️ Needs a signed-in eye — padhard's Missing/queue FAILED rows
The worded-error fix is deployed to both instances and verified by
code-presence in the live bundle (`/assets/index-DVAovdWp.js` carries the
sentences on both hosts), but **estate auth is in enforce, so nobody has seen
the rendered row**. Runs 5 and 6 are the natural test rows: open
<https://padhard.heygabi.ai/queue> signed in as someone with access and check
the two FAILED rows read *"This catalog's lookup allowance is used up until
1 September 2026…"* rather than a JSON body. Say-what-you-know and Look-again
should still be beside them.
- **✅ EBOOK DOWNLOAD IS NOW A ROLE, NOT A CHECKBOX (owner, 2026-08-17: *"For
  ebooks I don't want a download check box, I want to use roles we have. Set up
  the roles to match library."*)** — built in `catalog-platform`
  (`030930d`), nothing to do in this repo beyond the ripple already landed.
  **Why it appears on this board at all:** the pattern the owner names by
  "match library" is THIS repo's `@lc/core` `capabilitiesFor`, and the shared
  `packages/estate-auth` module is build-synced from that repo, so the change
  reached us whether we wanted it or not.
  - **What arrived here:** the `downloadEbooks` field left `SeenAnswer` /
    `SeenCache` / the `refresh` shape. `gate.test.ts`'s pinned shapes went back
    to `{status, visibility, checkedAt}` — the form they had before yesterday
    taught them the field. ⚠️ That is a ROUND TRIP, not a stale test; the file
    header explains it so nobody "fixes" it back.
  - **The grant now:** promote on the admin page's Audiobook role dropdown
    (`download` floors at `admin`). `vis_ebooks` — seeing the shelf and reading
    in the viewer — is UNCHANGED.
- **📱 Ebook reader PWA/offline — ON THE TABLE FOR LATER (owner, 2026-08-17:
  "Add pwa back on the table for later"):** not in viewer v1. ⚠️ The design
  constraint that must survive until then: offline caching stores book
  content on the device, so it is A FORM OF DOWNLOAD and gets gated by the
  `download` capability — **admin floor since 2026-08-17, and NOT the
  per-person `dl_ebooks` checkbox that briefly existed** — never bundled free
  with reading. Whoever builds it later starts from that sentence.
- **🔴 EBOOK GATE — the three things it left open (built 2026-08-17, whole
  record in [`DONE.md`](DONE.md)):**
  1. **Purge the edge cache.** `audiobooks.heygabi.ai/ebooks.json` was still
     served from Cloudflare's edge AFTER the deploy that stripped it —
     MEASURED: `Age:` climbing, while the same URL with a cache-buster
     returned the SPA fallback, so the origin was clean and the edge was not.
     A `Cache-Control: no-cache` request header did not shake it loose, and
     wrangler has no purge command (the session token holds `zone (read)`).
     **Owner:** Cloudflare dashboard → `heygabi.ai` zone → Caching →
     Configuration → Purge Custom URL, for `/ebooks.json` and
     `/dev/ebooks.json`. Until then the old manifest is still reachable at
     that exact bare URL.
  2. **The prod promote.** `ebooks.heygabi.ai` proxies the PROD branch, whose
     `site/ebooks.html` is still the pre-gate page — so the SHIM is not live
     on that hostname yet. Nothing leaks meanwhile (the manifest is stripped
     from both lanes on every publish), but the page a visitor meets there is
     the old one, which will simply fail to load a shelf. Conductor's call,
     as always.
  3. ~~**Ebook rows leave the estate index at the next CI deploy.**~~
     ✅ **CLOSED 2026-08-17 — the owner chose option A** (move the push out of
     CI into the local pipeline, the one writer that holds the manifest). It
     is now **STEP 7** of `audiobook_catalog/scripts/sync_to_drive.py`, run on
     every cycle including idle ones; the CI step was deleted and its
     `INDEX_PUSH_TOKEN` repo secret deleted with it (the Worker secret was
     rotated first, so the old value is inert). **Measured live the same day:
     the index holds 1,246 `audiobook`-source rows = 1,078 audiobooks + 168
     ebooks** (`index.heygabi.ai/api/health`); a manifest-less CI push landed
     1,078. Whole record in `audiobook_catalog/docs/DONE.md`; runbook in that
     repo's `docs/access/PIPELINE.md` ("STEP 7").
     ⚠️ **Two things to carry forward for this repo's own pushes:** never add
     a second writer of a REPLACE-semantics snapshot, and remember that an
     ebook missing from an **anonymous** `/api/search` is the permission gate
     working — check `/api/health` counts or search as a member instead.
Landed and archived — the TBR instant-clear built in `audiobook_catalog`
(`2ff816f`) and moved whole to [`DONE.md`](DONE.md). Only the prod promote of
that repo is outstanding, and it belongs to the conductor, not to this file.

### Second wave (rapid-fire, logged as they arrived)
- **Sequencing (owner):** deliver current batch → **Discord portal** (owner is
  nearly home for the owner-present steps) → **EPUB/PDF viewer** after.

- ✂️ **Donor reciprocity flip** — moved WHOLE to [`DONE.md`](DONE.md) on
  2026-09-18: it had been ON since 2026-08-19 (68ef43c), so this bullet, and a
  `wrangler.toml` comment, were a month stale.

- **EPUB/PDF in-browser reader** (owner ask 2026-08-16: *"how hard would it be
  to have a reader for EPUBs and PDFs so users could either preview or a read a
  book on the site?"*; sequenced after the Discord portal) —
  ✅ **DESIGN DONE 2026-08-17. PHASE 0a (bucket + file ingest) BUILT the same
  day** — see [§2.2a](info/ebook-viewer-design.md) for the evidence and
  `audiobook_catalog/docs/info/ebooks-r2-ingest.md` for the reference.
  📄 **[`info/ebook-viewer-design.md`](info/ebook-viewer-design.md)** — full
  design, measured, with rejected alternatives per section.
  **From phase 1a on, nothing is built: no worker route, no reader page, no
  rules change.** Nothing in `estate-ebooks` is readable by a browser, which is
  phase 0's success condition rather than a gap.
  - 🔴 **OWNER ACTION carried over from phase 0a: one book is not in the
    bucket.** ⚠️ **Measured: `wrangler r2 object put` refuses files over
    300 MiB** (`--pipe` too — it is the Cloudflare REST endpoint's ceiling, not
    wrangler's). Exactly one of the 168 is over it, the **393 MiB White Sand
    omnibus**. The S3-multipart fallback is written and size-selected but needs
    an **R2 API token** wrangler cannot mint (dashboard → R2 → Manage R2 API
    Tokens, Object Read & Write on `estate-ebooks`). ⚠️ **Check the duplicate
    question first** (§10): if the 143 MiB `whitesand.epub` is the same graphic
    novel, deleting the omnibus removes the only file that needs the token.
  - 🔴 **Pipeline wiring is a one-line conductor step, deliberately left
    undone** — `sync_to_drive.py` auto-runs 3×/day and was contested. It is
    **step 5.75**, not the design's 5.8 (the gate work took that slot the same
    day); the load-bearing part is that files land *before* the manifest naming
    them is published.
  **What the design changed about the first take** (which said "epubs off R2
  range requests, PDFs via pdf.js, real work is auth-gating"):
  - ⚠️ **The files are NOT in R2.** Measured: only covers are (1,850 + 83
    objects). The 168 ebook files live on the pipeline PC, mirrored to Drive
    and rclone'd to the shelf server. **An ingest phase exists that the
    framing did not price** — **1.805 GB / 1.681 GiB total** (138 EPUB =
    1.084 GiB, 30 PDF = 0.598 GiB), against R2's 10 GB free tier.
  - ~~⚠️ **Range requests are a PDF technique, not an EPUB one.** An EPUB is a
    ZIP; epub.js and foliate-js both fetch the whole archive. That inverts the
    phase order: **pdf.js first**, because it range-streams its own 181 MiB
    outlier by design where epub.js must *refuse* three books (393 / 143 /
    27.7 MiB) behind a size gate.~~
    🔬 **FALSIFIED BY MEASUREMENT 2026-08-17 →
    [`info/epub-streaming-findings-2026-08-17.md`](info/epub-streaming-findings-2026-08-17.md).**
    epub.js does fetch the whole archive (confirmed, 4 books, one `Range`-less
    `GET` each) at ~3× file size in JS heap — **1,207 MB for the 393 MiB
    omnibus**. But **ranges DO help EPUB**: foliate-js on a zip.js
    `HttpRangeReader` opened that same book in **15 ranges / 76.9 KiB /
    10.4 MB heap**. Consequences: **no 32 MiB size gate, no refusal card;
    renderer becomes foliate-js not epub.js** (decide before phase 3 stores a
    CFI, or it is a migration); **PDF-first loses its only deciding argument**,
    so 🔴 owner decision #1 below re-opens with new evidence.
  - ✅ The auth-gating call was right, and it is smaller than feared: the
    **`download` capability (floor `member`) is already committed** in
    `audiobook-worker/src/capabilities.ts`, on a Worker already deployed with
    the canonical verifier. This is that repo's **Phase 4**, already specced.
  - ⚠️ **It must NOT gate on §4.5 visibility** — `vis_audiobook` is the estate's
    *public* slice (anonymous callers get it), so gating on it gates on
    nothing. Ladder role, server-side, every request.
  - **Bearer-per-request, never a signed URL**: a copied URL must be a 401, and
    a presigned URL cannot be revoked mid-session.
  - Reading position becomes the **first `uid`-keyed collection in this
    estate** — the reader's readership is token-bearing by construction, unlike
    `reviews`/`readingLists`, which must stay display-name-keyed for legacy
    sessions.
  **Recommended phase 1** (after phase 0, the bucket + ingest step): the gated
  stream route on `audiobook-api.heygabi.ai` + a self-hosted pdf.js reader at
  `ebooks.heygabi.ai/read/`. Ships **behind `ESTATE_CHECK` enforce**, so it is
  dormant until the owner flips it.
  🔴 **Owner decisions before phase 1** (§11 of the doc, 8 of them; the two
  that matter most): **PDF first or EPUB first?** and **what "preview" means —
  ungated first chapter, or members-only read with a richer card + PDF
  first-page thumbnail?** (~~recommended: PDF first~~ — **the PDF-first
  recommendation is now unsupported**, see the measurement above; members-only
  still recommended).

## ☐ OWNER ACTION — 📸 photograph the Illumicrate editions and upload them (2026-08-14) — ⚠️ THE DASHBOARD NAG IS GONE, THIS NOTE IS NOW THE ONLY REMINDER

> **2026-08-18 (~14:15 Phoenix), owner order: "yes remove the need cover but
> keep it in our todolist."** Works 224–228 had `cover_status = 'standin'`
> cleared to NULL (art unchanged, 5 change_log rows, batch
> `illumicrate-standin-clear-20260818`) so `/?needs=cover` measures **0**.
> The stand-in flag was the reminder mechanism — with it gone, THIS section
> is the reminder of record. When the photos are taken: each work page →
> Cover panel → upload; every prior cover stays selectable in the
> "Choose from known covers" grid forever (content-addressed R2 + audit
> history), so nothing about the interim art is lost.

The Percy Jackson ILLUMICRATE editions need their own photos added as
edition/cover images — the audiobook covers now being pulled are the standard
art, not the Illumicrate art. Owner action: photograph the Illumicrate copies
and upload via each work's cover UI (Replace cover / the edition row).
Owner's words: "Leave me a note somewhere to add the illumicrate editions
photos."

⚠️ **These five works (224–228) are now the ENTIRE `/?needs=cover` list.**
Measured in production D1 2026-08-18 19:16 UTC with the route's own predicate
(`NEEDS_COVER`, `w.cover_url IS NULL OR w.cover_status = 'standin'`): it
returns 224, 225, 226, 227, 228 and nothing else, out of 448 works. The
box-set split's coverless offspring all filled — see [`DONE.md`](DONE.md).

⚠️ **No backfill script can close this one, and re-running one is wasted
time.** `backfill-work-covers.mjs` and `backfill-missing-covers.mjs` both
select on `cover_url IS NULL OR cover_url = ''`; these rows have a populated,
verified-loading URL (59–73 KB each, re-checked 2026-08-18) and are on the
list only via the `cover_status = 'standin'` half of the predicate, which no
script reads. It closes with a photograph and the cover UI, or not at all.

---

> ✂️ **2026-09-05:** *"❓ OWNER DECISION — `import-shop-orders.mjs`: NULL
> publisher, or `copy.vendor`?"* moved WHOLE to [`DONE.md`](DONE.md) by W6-SHOP.
> The owner settled it as **both** halves, not a choice: `edition.publisher` is
> NULL unless the source row names a real publisher, and the shop goes to
> `copy.vendor`. Importer fixed (`8de3b9a`), swept on both instances
> (`0b1f34e` — **0 rows changed on each**, and 0 is the result), rule written up
> in [`info/crowdfunding-and-accessories.md`](info/crowdfunding-and-accessories.md) §9.

---

## ☐ `import-illumicrate-percy-jackson.mjs` writes the SHOP into `edition.publisher` too (found 2026-09-05)

**The same defect the shop importer just had, in a second importer.**
`scripts/import-illumicrate-percy-jackson.mjs:118` writes its `VENDOR` constant
— `'Illumicrate'` — into `INSERT INTO edition (…, publisher, …)`. Illumicrate is
a subscription box that commissions exclusive printings; it is the **vendor**,
and the publisher of a Percy Jackson hardcover is Puffin or Disney Hyperion.

**Measured 2026-09-05 on production:** editions **307–311** (works **224–228**)
carry `publisher = 'Illumicrate'`. padhard holds **0**.

⚠️ **This is NOT a copy of the shop-order fix, and the reason it was left out of
that batch matters:** three of the five rows now read `source = 'openlibrary'`
(308, 309 read `manual`; 307, 310, 311 read `openlibrary`) — a later backfill
has been over them, so "the importer wrote this" is no longer provable from the
row. Deciding those five needs the same per-row evidence
`fix-retailer-publishers-2026-09-02.mjs` gathered, not a sweep.

Also note the owner still owes photographs for these exact five works (the
Illumicrate section above), so the rows will be touched again anyway.

### ✅ DRY-RUN READY 2026-09-05 (W6-DEFECTS) — ☐ AWAITING THE OWNER

- **Importer fixed** — `PUBLISHER = null` plus testable `editionSql` / `copySql`
  halves, pinned by `scripts/test/illumicrate-import.test.mjs` (12 cases; whole
  suite **2572 pass / 0 fail**). ⚠️ It is now a **`tsx`** script, not `node`.
- **Data half** — `scripts/fix-illumicrate-publisher-2026-09-05.mjs`: dry run by
  default, an explicit id list with **asserted from-values** (the
  `fix-retailer-publishers-2026-09-02` shape, deliberately **not** a
  `source='manual'` sweep, because three of the five read `openlibrary`).
- 🔴 **All five go to NULL, and that IS the evidence, not a shrug.** Measured
  2026-09-05: the announcement page names no publisher; every row carries the
  owner-verified note *"no ISBN printed on this edition"*; and the `isbn13`
  values three of them DO carry belong to **other books** — 307 = the 2006
  Disney-Hyperion US printing, 308 = *La mer des monstres* (**Albin Michel**,
  FRENCH), 311 = *Ostatni Olimpijczyk* (**Jaguar**, POLISH), read from
  openlibrary.org that day. There is no prefix registrant left to attest
  anything, and §9.1 says the ISBN ladder fills the column later.
- **Dry run:** main **5 publishers → NULL, 0 copy-vendor fills** (copies 104–108
  already read `vendor='Illumicrate'`), 5 change_log rows, 10 statements.
  padhard **0** — *"Nothing to do."*
- ☑ ~~**The owner's command:**~~ ✅ **APPLIED — the owner ran it at
  `2026-09-06 00:45:53Z` (2026-09-05 17:45 Phoenix).** Re-measured by W6-ISBN
  against production: editions **307–311 all read `publisher IS NULL`**, and
  `change_log` holds **5 rows** for batch
  `fix-2026-09-05-illumicrate-publisher`. ☐ Owner review is the only step left:
  <https://library.heygabi.ai/work/224>.
  ⚠️ **NOT verified: the `--friend` half.** No padhard `change_log` batch exists
  — which is also exactly what a correct no-op looks like, so this is evidence
  of nothing either way.

⚠️ **A THIRD defect found while measuring this one — it has its own section
below**: *"The 2026-08-20 ISBN backfill filed ISBNs belonging to other books"*.
⚠️ **Note for anyone re-deriving it: the `updated_at 15:33:26` evidence on
307–311 is GONE** — the publisher fix above bumped all five rows to
`2026-09-06 00:45:53`. The other 40 rows of that batch still carry the original
stamp, which is how the blast radius was measured.

---

## ☐ The seven shop-order copies are not linked to their editions (found 2026-09-05)

**Measured 2026-09-05 on production main:** copies **109–115** (works 229–235,
`vendor = 'Barnes & Noble'`) all have `edition_id = NULL`, even though
`import-shop-orders.mjs` inserted editions **322–328** for exactly those seven
works in the same run. So every one of those books has a copy and a printing
that do not know about each other.

The **mechanism** is fixed for future runs — `matchEditionIds` (commit
`8de3b9a`) matches on work + format + `edition_name` instead of the old
`publisher = <vendor>` predicate. **These seven are not repaired**, and were
deliberately kept out of the publisher sweep: linking a copy to a printing is a
different decision from clearing a wrong column, and the sweep joins on
`copy.edition_id` precisely so it cannot guess. ⚠️ A work-level fallback
(`copy.work_id = edition.work_id`) is the tempting fix and the wrong one — a
work can hold several printings.

⚠️ **Not yet established:** *why* they came out NULL. At import time `publisher`
did hold `'Barnes & Noble'`, so the old lookup should have matched. Worth
finding out before assuming the new code would not have done the same.

### ✅ DRY-RUN READY 2026-09-05 (W6-DEFECTS) — ☐ AWAITING THE OWNER

🔴 **It is TWELVE copies, not seven.** The Illumicrate importer produced the same
result nine seconds after inserting its editions — copies **104–108** also read
`edition_id = NULL`. Two importers, two different lookup predicates, one week.

🔴 **Root cause STILL NOT ESTABLISHED**, but the field is much narrower. Ruled
out, each measured 2026-09-05: **not ordering** (editions 322–328 `14:19:32`,
copies 109–115 `14:19:39` — 7s; Illumicrate 9s); **not the predicate's value**
(`change_log` batch `fix-retailer-publishers-2026-09-02` proves those editions
read `publisher='Barnes & Noble'` from import until 2026-09-02); **not the
`--file` summary bug** (`query()` moved to `--command` in `052a726`, 2026-08-10
07:28 Phoenix — before both runs); **not the read path today** (both predicate
shapes re-run against production return the right rows, correctly typed,
ampersand and all); **not a double run** (7 editions for 7 works, 5 for 5).
The strongest surviving candidate is a **read-after-write visibility gap**
between `execute()` and the `query()` immediately after it on `--remote` — it
would explain both importers and nothing else measured does — but proving it
needs a scratch-table write, which is the owner's call, not a dry run's.

#### 🔴 TESTED 2026-09-05 (W6-ISBN, on the owner's authorisation) — **20/20 hits, the hypothesis is WEAKENED, not killed**

`scripts/experiments/d1-read-after-write-2026-09-05.mjs` — re-runnable, MAIN and
`--remote` only (`--friend` and local are refused), everything inside
`_scratch_raw_test`, dropped in a `finally` and **the drop verified against
`sqlite_master`** (it is gone; re-checked after the run). Each trial mirrors the
importers exactly: **five rows in ONE `execute()`**, then **one `query()`** with
no pause; a miss is retried at 100/250/500/1000/2000 ms so the *length* of any
gap would be measured, not just its existence.

**Result: 20/20 immediate hits, 0 recovered-after-a-wait, 0 never visible.**
Mean write 2,733 ms, mean read 1,661 ms.

⚠️ **Weakened, not killed, and the difference is the whole point:** the same two
functions against the same remote D1, but **not** the same colo, load or D1 build
as the August runs, and a rare race need not appear in twenty tries. Do not
write *"D1 is read-after-write consistent"* anywhere on the strength of this.

☑ ~~**What is still on the table**, in the order worth checking — written up in
[`info/gotchas.md`](info/gotchas.md) under the symptom heading:
(1) a `--file` write that returned before it was durable — `execute()` decides
success by whether the output *parsed*, never by exit code, so a partially
applied batch looks identical to a clean one; (2) the lookup predicate genuinely
matching nothing at the time — the `change_log` evidence covers `publisher` but
**not** `edition_name` or `format`, which the Illumicrate lookup also used;
(3) a silent throw inside the read swallowed by a degrade-never-break `try`.~~

### 🔴 ALL THREE CHECKED 2026-09-07 — all three come back NEGATIVE. Root cause still open, but the field is now one item wide

Full workings, with the commands and the production reads:
[`info/gotchas.md`](info/gotchas.md), same symptom heading. In brief:

| | Candidate | Verdict 2026-09-07 |
|---|---|---|
| 2 | the lookup predicate matched nothing | 🔴 **REFUTED** — and this entry described it wrongly |
| 3 | a silent throw swallowed by a `try` | 🔴 **REFUTED** — there is no `try`, and the copies were written |
| 1 | a `--file` write not yet durable | ⚠️ **A REAL, SEPARATE DEFECT — but not this bug** |

⚠️ **Correction to the line above: the Illumicrate lookup did NOT use
`edition_name` and `format`.** `git show 7c6dfb8` has it on **`edition_name`
alone** — and `EDITION_NAME` is byte-identical then and now, the same JS constant
that built the `INSERT` nine seconds earlier **in the same process**. So the
value cannot have been wrong. Re-read against production: editions 307–311 hold
that exact name and `format = 'hardcover'`. **The read returned nothing for a
predicate five rows satisfied.**

⚠️ **Candidate 1 is a live defect in `scripts/lib/d1.mjs` that nobody has
filed.** Measured: a two-statement `--file --remote --json` batch returns **ONE
summary object with ONE `success` flag**, so `execute()`'s per-statement guard
(`results.filter(r => r?.success === false)`) is **dead code on the remote
path** — it cannot see a partially applied batch. What does protect the scripts
is that a failing statement returns `{"error":{…}}` and exit 1, which makes
`runWrangler` throw. ☐ Worth its own fix; ☐ whether a remote `--file` batch is
**atomic** is still unknown and needs a write to answer.

**What is left is one mechanism, and it is measured:** D1's write response
carries a `finalBookmark` — the token that makes a following read wait for that
write — and ⚠️ **`wrangler d1 execute` has no flag that accepts one**, while
`d1.mjs` spawns a fresh `npx wrangler` per call and drops it. So nothing here
can make a read wait for the write before it.

⚠️ **NOT a conclusion, and must not be written up as one.** Whether this database
has read replication enabled at all is **unmeasured**; both probe reads reported
`served_by_primary: true`, which settles nothing either way — and the 20/20
experiment would look identical if it only ever hit the primary.

☐ **The one check that would settle it** (needs the owner): capture
`meta.served_by_primary` on the READ side of the write→read experiment until a
`false` appears, **or** read the replication setting off the Cloudflare
dashboard. ⚠️ Nothing was linked, repaired or written by this pass — inferring
which printing is owned stays the forbidden guess.

**What the UI shows today** (`effectiveFormat` in `apps/web/src/lib/shelf-view.ts`):
an unlinked copy on a work with ONE printing already renders correctly
(`resolved-sole`) — so **the seven B&N copies are invisible as a defect**. An
unlinked copy on a work with SEVERAL printings cannot be attributed and falls
back to a bare format word — **that is the five Illumicrate copies**, works
224–228 holding 2–3 printings each. The five are the ones a person can see.

**Script:** `scripts/fix-copy-edition-links-2026-09-05.mjs`, dry run default,
⚠️ run with **`npx tsx`** (it reuses `matchEditionIds`, which reaches
`crowdfunding.ts`). Three tiers: **A** the 12 evidenced importer rows (default);
**B** `--all-unambiguous`, every other sole-edition copy — **not** default,
because `copy` has no `format` column, so it is an inference that could fabricate
which printing is owned, and the shelf already renders those right without a
link; **C** ambiguous, listed with every candidate, never linked.

| Dry run 2026-09-05 | main | padhard |
|---|---|---|
| copies / `edition_id IS NULL` | 450 / **419** | 677 / **503** |
| **Tier A — would link** | **12** (104–115) | **0** |
| Tier B — sole-edition, NOT claimed | 357 | 485 |
| Tier C — ambiguous, for the owner | **50** | **3** |
| no edition exists — untouched | 0 | **15** |

☑ ~~**The owner's command:**~~ ✅ **APPLIED — the owner ran tier A at
`2026-09-06 00:46:09Z` (2026-09-05 17:46 Phoenix).** Re-measured by W6-ISBN:
`change_log` holds **12 rows** for batch `fix-2026-09-05-copy-edition-links`.
☐ Owner review: <https://library.heygabi.ai/work/224> (the five Illumicrate
cards) and <https://library.heygabi.ai/work/229>.
⚠️ **NOT verified:** the `--friend` half (a padhard no-op leaves no trace), and
nothing on either page has been looked at since.
☐ Separately, **decide Tier B** (`--all-unambiguous`) — 357 main / 485 padhard.

↩️ Tier C's padhard list includes copies **#131 and #320 on work #136 *Mate***,
which is the *"ONE ROW NEEDS THE OWNER"* item already open in the signed-editions
section above — same question, now printed with both candidates beside it.

---

## ☐ The 2026-08-20 ISBN backfill filed 12 ISBNs belonging to other books (W6-ISBN, 2026-09-05)

**Writer named, blast radius measured, THREE guards built and tested, tier A
APPLIED, tiers B and C approved and DRY-RUN READY — ☐ awaiting the owner's two
commands (below).** Full post-mortem with every number:
[`info/isbn-ladder.md` §7](info/isbn-ladder.md); the owner's ruling and tier C:
[§7.6](info/isbn-ladder.md).

**The writer is `scripts/backfill-missing-isbns.mjs`**, run `--remote --commit`
twice on **2026-08-20** — **15:33:26Z** (free rungs, 45 rows in one batch) and
**18:03–18:04Z** (the `--llm` rung, 19 rows). Five lines of evidence: its own
three stdout logs are still in the repo root (⚠️ **UTF-16LE** —
`iconv -f UTF-16LE` to read them) and name the command; the ISBNs they report
finding are the ISBNs on the rows; the version in force that day wrote
`source = <rung>` **bluntly**, which is the `manual → openlibrary` flip (the
`CASE` that preserves `manual` landed four days later in `fd705b0`); its
rung→source mapping produces all three source values seen, and nothing else in
this repo writes `edition.source = 'research'` beside an `isbn13`; and it logged
nothing, matching the absence. ⚠️ **Honest gap: the 15:33:26Z batch has no
surviving log of its own** — it is attributed by code-path signature.

🔴 **Why it hit exactly the wrong rows, and it is structural rather than bad
luck:** `CANDIDATES_SQL` takes works with no ISBN on ANY edition and writes to
the **oldest** edition row. On this catalogue those works are the crowdfunded and
exclusive ones, so the target is nearly always the SPECIAL printing — **42 of the
43 rows it filled**. And rung 1 read `doc.isbn` off an Open Library **work**
record (*"ALL isbns from all editions of this work"*) while the title gate scored
the **work's** title, so a translation passes at `sim 1.00`.

| Blast radius, measured 2026-09-05 | main | padhard |
|---|---|---|
| rows the run filled that still carry an ISBN | **43** | **0** |
| **Tier A — wrong object** (foreign language, wrong medium, or contradicted by the row's own name) | **12** | **0** |
| Tier B — right book, wrong printing (the row's own name says *"no per-volume ISBN recorded"*) | **17** | **0** |
| **Tier C — a crowdfunded/collector's printing he HOLDS** (approved 2026-09-05 18:29 — see the ruling below) | **13** | **0** |
| left out — no evidence of being a special printing at all (#507 only) | 1 | 0 |

padhard was **unreachable** by that run (`scripts/lib/d1.mjs` gained `--friend`
on 2026-08-22; her earliest edition writes are 2026-08-22 02:00Z) — re-measured
rather than argued, and the zero is a result.

### ✅ The WRITER is fixed — three guards + `change_log`, exercised on production

`scripts/lib/backfill-safety.mjs` gains three pure functions, pinned by
`scripts/test/backfill-safety.test.mjs` with the real wrong ISBNs and the real
production `edition_name`s as fixtures (**+14 cases 2026-09-05 13:xx**, then
**+14 more that evening for `isCrowdfundedPrinting`** — that file is now **35
pass / 0 fail**):

- **`declaresNoIsbn`** — a printing whose own `edition_name`/`note` states no
  ISBN exists is skipped and printed. ⚠️ Deliberately **narrow**, and it stays
  narrow: it matches a statement about an absent ISBN, never the words
  "Kickstarter" or "Collector's Edition".
- 🔴 **`isCrowdfundedPrinting`** — added **2026-09-05 18:29** on the owner's
  ruling. A crowdfunded / collector's / campaign printing he HOLDS is skipped,
  because an absent ISBN there is his recorded answer. ⚠️ It is the widening the
  guard above refuses to make, kept as a **separate function** because it rests
  on a fact about this household rather than on the row alone. Details below.
- **`isbnLanguageVerdict`** — `foreign` refuses, `ok` and `unknown` proceed. An
  attested language beats the registration group (a `979-8` KDP book is
  English); a non-English group with no attested language is `foreign`.
  Rung 1 now probes the **per-edition** `/isbn/<isbn>.json` record (⚠️ never the
  work-level one, which aggregates every translation — that shape is the bug);
  rung 2 reads `volumeInfo.language` at no extra call; rung 2.5 gets the same
  probe, being the rung that had no gate at all.
- **Every write now logs a `change_log` row per changed field**, batch
  `isbn-backfill-<ISO timestamp>` — it logged nothing before, which is the whole
  reason this took a fortnight to find.

**Exercised on production, dry run** (`--remote`, no `--commit`): 34 works → **1
skipped by `declaresNoIsbn`** (#450 *Dungeon Born*), **1 refused by the language
gate** (`9784047336582`, **978-4 = Japan**, proposed by LibraryThing for
*Sanctuary: The Art Book of Yuumei*), 10 updates + 10 `change_log` rows.

### ☑ The DATA fix — tier A APPLIED by the owner 2026-09-05 18:23 Phoenix; B and C approved at 18:29 and awaiting his run

`scripts/fix-foreign-isbns-2026-09-05.mjs`: explicit id list, **asserted
from-values** (a moved row stops the run), `isbn13 → NULL`, `source → 'manual'`
only where that is evidenced, one `change_log` row per field, batch
`fix-2026-09-05-foreign-isbns`. Dry run is the default.

**Dry run 2026-09-05:** main **12 isbn13 → NULL, 3 sources restored to
`manual`** (307/308/311 — provable from their two untouched Illumicrate
siblings), 15 change_log rows, **27 statements**. padhard **0** and it says why.

☑ ~~**The owner's command — dry-run ready, awaiting owner:**~~ ✅ **APPLIED — the
owner ran tier A at 2026-09-06 01:23:49Z (18:23 Phoenix); measured straight
after in main's D1: all 12 editions `isbn13 = NULL`, 307/308/311 back to
`source = 'manual'`, `change_log` holds 12 `isbn13` + 3 `source` rows for batch
`fix-2026-09-05-foreign-isbns`. padhard: 0 rows for the batch, as the dry run
said (a no-op leaves no trace, so whether the `--friend` line was run is
unknowable and does not matter).** The lines, kept as the record:
`node scripts/fix-foreign-isbns-2026-09-05.mjs --remote --commit`
then `node scripts/fix-foreign-isbns-2026-09-05.mjs --remote --friend --commit`
(expected no-op). Review: <https://library.heygabi.ai/work/224>,
<https://library.heygabi.ai/work/220> (*Words of Radiance*, the leatherbound) and
<https://library.heygabi.ai/work/464> (*Oathbringer*).

### 🔴 The owner RULED 2026-09-05 18:29 Phoenix — tiers B and C are both approved

> **Owner, verbatim:** *"For the kickstarters we have in stock the ISBNs are
> recorded if they exist."*

⚠️ **That answers BOTH open decisions below at once, and it does so by turning
them from judgement calls into the same finding as tier A.** On a crowdfunded
printing he holds, `isbn13 IS NULL` is a **measured absence** — he records the
ISBN at entry when the object carries one — so the 2026-08-20 run did not fill a
blank, it **overwrote a recorded fact with a guess**. Read as a standing rule:
**an in-stock crowdfunded printing with no ISBN has none.** Full write-up, with
the per-row table and the evidence for every `source` restore:
[`info/isbn-ladder.md` §7.6](info/isbn-ladder.md).

☑ **Tier B — the 17 slipcase volumes: APPROVED.** ~~It is **not** default because
it is a judgement about physical objects, not a measurement.~~ The judgement was
made. Flag unchanged: `--also-declared-no-isbn`.

☑ **Tier C — 13 crowdfunded rows: APPROVED and BUILT.** New flag
`--also-crowdfunded`; `--all-tiers` runs A + B + C. Rows #317 #319 #320 #330
#331 #332 #334 #335 #343 #344 #345 #349 #350 — every `from` value **re-read live
from production 2026-09-05** before the list was written, and the
asserted-from-value guard still stops any row that has moved since.

⚠️ **#507 is deliberately NOT in tier C — that is 13 rows, not 14.** *The Book of
Mormon*, work 375, `9780929753249`. Measured: `edition_name` **NULL**, `note`
**NULL**, `format` `paperback`, both owned copies (#283, #291) carry no
`edition_notes` and have `leatherbound`/`slipcase`/`sprayed_edges` all 0, and no
crowdfunding importer in `scripts/` names it. `isbn-ladder.md` §7.1 had already
called it *"the one ordinary printing"* among the 43. The ruling is about *"the
kickstarters we have in stock"* and nothing on this row says it is one.

☐ **#507 is still an OPEN question, just a different one — and it needs the
owner.** The ISBN on it is Stratford Books' *"Hand Leather Bound Pocket
Edition"* (Open Library `OL8358629M`, 2007, English, `physical_format:
Leather-bound`) sitting on a row whose `format` is `paperback` — **wrong
medium**. 🔴 It is English and `978-0`, so `isbnLanguageVerdict` returns
`unknown` and **the language gate will never catch it**. Is his copy that pocket
edition, or an ordinary paperback? Review:
<https://library.heygabi.ai/work/375>.

✅ **Built 2026-09-06 (W8-GUARD): the repair now EXISTS behind its own flag, and
is still nobody's decision but his.** `fix-foreign-isbns-2026-09-05.mjs` gains
**TIER D**, one row, opted into by name with `--tier D`. 🔴 **Deliberately NOT
part of `--all-tiers`** — that string is already written into this file as the
owner's A + B + C line, and a flag that quietly grows a fourth meaning is how a
runbook goes stale. Its `change_log` note (`WHY_WRONG_MEDIUM`) says in its own
words that this is a **decision about a physical object, not a measurement**, so
a reader a year from now cannot mistake the two.

**Dry run 2026-09-06, `--remote --tier D`, production `library-catalog`:** the 12
tier A rows report *already applied*; **1 `isbn13` → NULL** (ed#507), **0**
source restores (the pre-backfill provenance is not evidenced for this row), **1
`change_log` row**, **2 statements**. Nothing written.

❗ **THE OWNER'S COMMAND — only if the answer is "an ordinary paperback".**
PowerShell 5.1:

```
cd C:\Users\nbasl\OneDrive\Documents\vs-code-repos\bookbuddy\library_catalog; node scripts/fix-foreign-isbns-2026-09-05.mjs --remote --commit --tier D
```

⚠️ If his copy **IS** the Stratford leather pocket edition, do **not** run it:
the ISBN is then correct and `format = 'paperback'` is the wrong half, which is
a different one-column fix on <https://library.heygabi.ai/work/375>. There is no
`--friend` line — the id list is main-instance only.

**Dry run 2026-09-05, `--remote --all-tiers`, production `library-catalog`:**

| | |
|---|---|
| rows in the evidence list | **42** (A 12 + B 17 + C 13) |
| ✅ already applied (tier A, landed 2026-09-06 01:23:49Z) | **12** |
| isbn13 → NULL | **30** (A 0, B 17, C 13) |
| `source` restored to `manual` | **10** (all tier C: #330 #331 #332 #334 #335 #343 #344 #345 #349 #350) |
| `change_log` rows | **40** |
| statements | **70** |

**`--remote --friend --all-tiers` (padhard): still nothing to do**, and its zero
is re-measured, not asserted — 0 printings declaring no ISBN yet carrying one,
1 non-English registration group (the known #605 *Italian Affair*), and a **new
third signature**: 6 crowdfunded/collector's printings carrying an ISBN. ⚠️ **Not
the same defect** — all 6 already HAVE an ISBN (five *"Bn exclusive"*, two
*"Collector edition"* deluxe limiteds), a retail exclusive genuinely gets its own
trade ISBN, and **the ruling is about HIS habit; nobody has asked Diva about
hers.**

☑ ~~**THE OWNER'S COMMANDS — B and C are approved but NOT YET RUN.**~~
✅ **APPLIED — re-measured 2026-09-06 (W8-GUARD) on production
`library-catalog`, because this line said the opposite and was wrong.**
`change_log` holds **55** rows for batch `fix-2026-09-05-foreign-isbns`:
**42 `isbn13`** (12 A + 17 B + 13 C) and **13 `source`** (3 A + 10 C), the last
of them at **2026-09-06 02:32:09Z** — an hour after tier A. Spot-checked in the
data: ed#343 / #344 / #345 (*Space Knight* 2, 3, 4) all read `isbn13 NULL` /
`source 'manual'` today. A re-run of the lines below is now an idempotent no-op
that reports every row as *already applied*. The lines, kept as the record:

```
cd C:\Users\nbasl\OneDrive\Documents\vs-code-repos\bookbuddy\library_catalog; node scripts/fix-foreign-isbns-2026-09-05.mjs --remote --commit --all-tiers
cd C:\Users\nbasl\OneDrive\Documents\vs-code-repos\bookbuddy\library_catalog; node scripts/fix-foreign-isbns-2026-09-05.mjs --remote --friend --commit --all-tiers
```

The `--friend` line is an expected **no-op** and is run for the same reason as
last time: so the zero is measured rather than assumed. Review afterwards:
<https://library.heygabi.ai/work/237> (*The Dungeon Anarchist's Cookbook*,
Kickstarter limited hardcover), <https://library.heygabi.ai/work/238>
(*Ritualist*, Grimoire faux leather) and <https://library.heygabi.ai/work/257>
(*Ascend Online*, Kickstarter Collector's Edition).

### ✅ The writer now REFUSES these rows — and it caught two the owner had just repaired

`scripts/lib/backfill-safety.mjs` gains **`isCrowdfundedPrinting(editionName,
note)`**, wired into `scripts/backfill-missing-isbns.mjs` as guard 1b beside
`declaresNoIsbn`. ⚠️ **It is a SECOND function, not an edit to the first, and
that is deliberate:** `declaresNoIsbn` refuses a row that *states* no ISBN exists
— true in anyone's hands — and stays narrow. This one refuses a crowdfunded
*object*, and is sound only because of the owner's stated data-entry habit. A
future session must be able to move one without moving the other.

**Exercised on production, dry run** (`npx tsx scripts/backfill-missing-isbns.mjs
--remote`, no `--commit`), 2026-09-06 01:44Z: 411 works, **45** with no ISBN on
any edition → **9 skipped by `declaresNoIsbn`**, **19 skipped by
`isCrowdfundedPrinting`**, **17 searched** (34 before the guard), 10 found, 20
statements planned.

🔴 **Two of those 19 are editions #316 and #329 — tier A rows the owner had
repaired two hours earlier.** Without this guard the next backfill run would have
re-filled them and the repair would have had a half-life of one sweep. That is
the result worth keeping, not the count.

☐ **padhard, one row, unrelated to this run:** edition **#605** *Italian Affair*
carries `9789358568417` (**978-93 = India**), the only non-English registration
group on that instance. Not written by the 2026-08-20 run; ~~nobody has checked
it.~~

✅ **Checked 2026-09-06 (W8-GUARD) — and the "foreign" half is ANSWERED: it is
ENGLISH.** Open Library's per-edition record `/isbn/9789358568417.json` (probed
live, HTTP 200) reads `languages: ["eng"]`, `publishers: ["Prakash Book Depot"]`,
`publish_date: "2023"`, title *Italian Affair*, author `OL3873654A` — the same
Amanda Burns the row names, and the only Open Library search hit for that
title+author. So `isbnLanguageVerdict` returns **`ok`**, not `foreign`: an
attested language beats the registration group, and `978-93` only says who
*registered* the prefix. ⚠️ This row is **not** the 2026-08-20 defect, and the
language gate would not refuse it today.

☐ **What is left is a question for DIVA, not a repair.** The row is unchanged
since `2026-08-26 02:11:25` (`source = 'openlibrary'`, `format` paperback,
`edition_name` NULL), so the ISBN is a *lookup's* answer rather than something
she typed. An Indian English-language printing is a real printing; the open
question is only whether it is the one on her shelf. ⚠️ **Nobody has asked
her** — the same standing asymmetry `isCrowdfundedPrinting` records: the owner's
rulings are about the owner's stock. Review:
<https://padhard.heygabi.ai/work/618>.

---

> ✂️ **2026-09-02:** *"Pagination does not scroll to top — physical book
> library"* moved WHOLE to [`DONE.md`](DONE.md). ⚠️ It was **half-shipped and
> silently broken**: the effect had existed since 2026-08-21 and `focus()`
> scrolls by default, so it undid its own `scrollTo`.

---

## Legend

| Mark | Meaning |
|---|---|
| ✅ | Done and verified |
| 🚢 | Deployed to production |
| 🔨 | In flight |
| ⏸️ | Blocked — the blocker is named |
| 💤 | Deliberately deferred |

---

## Production right now

✅ **Re-measured 2026-09-05 (AUD-library) against production `library-catalog`,
because the figures here were 24 days old and had drifted by 92%:**

| | works | editions | owned copies | preordered |
|---|---|---|---|---|
| **2026-09-05 (current)** | **496** | **567** | **432** | **15** |
| ~~2026-08-12~~ | ~~258~~ | ~~288~~ | ~~152~~ | ~~12~~ |

⚠️ **Do not treat any of these as durable.** The catalog gains books whenever
the owner scans, which is why the 2026-08-12 row went unnoticed at less than
half the truth. ⚠️ **This table is the MAIN instance only** — padhard is a
separate D1 and is not counted here. The re-measurement did NOT cover the two
right-hand columns the old table carried (audio rungs 134, series_volume 147);
those are unread and their 2026-08-12 ages stand, so they are dropped from the
table above rather than restated as if current.

~~Measured **2026-08-12**, live version `d441ecd1`~~ — the version id is also
stale; both instances serve `assets/index-BcUnvzMK.js` today.

Movement since the crowdfunding rescan landed: works 233 → 258, owned copies
117 → 152. Audio corroboration: **17 series confident, 2 hedged** — and the 2 are
now confirmable by hand, see below. Of the 70 live `audiobook_holding` rows,
**all 70 are `exact`**; zero rest on containment.

---

---

### ☑ Completionist Chronicles 12 & 13 — the four copies EXIST and #238 is flagged (re-measured 2026-09-05) — ☐ one owner question left on 239–242

🔴 **Corrected 2026-09-05 (AUD-library): the data work in this section is
DONE and the section still read `🔨 in flight`.** Measured against production
`library-catalog`:

| Claim here | Measured 2026-09-05 |
|---|---|
| works **#34** *Untapped* and **#33** *Unmapped* have **0 copies** each; four copies to record | `SELECT COUNT(*) FROM copy WHERE work_id IN (33,34)` = **4** — the four copies exist |
| #238 *Ritualist*'s hardcover copy "needs `is_signed` flipped to true" | `SELECT SUM(is_signed) FROM copy WHERE work_id = 238` = **2** — flipped, and on two copies |

⚠️ **NOT verified:** that the four copies on 33/34 are the right FORMATS
(a signed paperback *and* a signed hardcover each) and carry `is_signed`; only
the row count was read. Somebody should eyeball
<https://library.heygabi.ai/work/34> and <https://library.heygabi.ai/work/33>.

☐ **The one genuinely open thing is the owner question at the foot of this
section** — whether 239–242 (*Regicide*, *Rexus*, *Raze*, *Ruthless*) are
signed too. It is unchanged and must not be inferred from #238.

The original entry follows.

Owner: *"These are a part of completionist chronicles. The pictures I uploaded are
paperback copies that are signed we also have hardcover versions of each of these
signed too."*

⚠️ **Both works already exist and both are ebook-only**, so this is four copies to
record, not two books to add:

| work | title | vol | has | needs |
|---|---|---|---|---|
| **#34** | Untapped | 12 | `ebook_epub`, **0 copies** | signed **paperback** + signed **hardcover** |
| **#33** | Unmapped | 13 | `ebook_epub`, **0 copies** | signed **paperback** + signed **hardcover** |

Both Dakota Krout / **Mountaindale Press**. No ISBNs — the photographs are front
covers and back blurbs, no barcodes — so the editions go in without one and a
barcode scan can fill them later.

⚠️ **`copy.is_signed` is the whole point of this entry.** It is one of the fields
`docs/info/crowdfunding-and-accessories.md` says *only a person can fill* — no
importer or lookup will ever set it — so if these four copies are recorded without
ticking **Signed**, the fact is lost and nothing will flag it. The **Record a copy**
panel is the right tool: it creates the edition, the copy, and carries the Signed
checkbox in one go.

⚠️ Note the rest of the series for contrast: works **238–242** (*Ritualist*…
*Ruthless*) each hold a hardcover with **`signed = 0`**.

**✅ And that question is now partly answered — #238 *Ritualist*'s hardcover IS
signed.** Owner, with a photo of the hardcover: *"Another for completionist
chronicles this book is hard cover signed."* So this is **not** a new copy to add
— #238 already holds the hardcover, and its existing copy needs `is_signed`
flipped to true.

⏳ **Still unknown for 239–242** (*Regicide*, *Rexus: Side Quest*, *Raze*,
*Ruthless*) — all four hold a hardcover with `signed = 0`. If the whole
Kickstarter set is signed then all four are wrong, but ⚠️ **do not infer it from
#238** — one confirmed book is not evidence about four others, and this is exactly
the kind of "it was probably the same" guess the catalog refuses elsewhere. Ask,
or look.

---

---

### ⚠️ THE SCANNING IS NOT FINISHED — more books arrive tomorrow

Owner, on going to bed 2026-08-13: *"be aware we're not done scanning books, just
done for the night, more will come tomorrow."*

**This reprioritises the overnight list.** The catalog went 258 → 342 works in one
evening and will keep growing, so **a fix on the intake path pays off repeatedly
while a one-off data correction pays off once.** Prefer, in this order:

1. **Intake-path fixes** — the edition picker, a format question at intake (a board
   book still lands as `paperback` through `AddWork`, the scan path and any
   importer — see the standing rule in `docs/info/series-formats-and-audiobooks.md`),
   and anything that stops the Open Library **work-level aggregate** bug recurring.
   ⚠️ That last one corrupted three works tonight and *will* fire again on the next
   series whose OL record is filed that way.
2. **Cover swap** — 147 covers are third-party hotlinks and every new book adds more.
3. **One-off data cleanup** — last, and never at the cost of 1 or 2.

⚠️ **Do not treat the catalog as final.** Anything that assumes a fixed row count, a
complete series, or an empty queue will be wrong by tomorrow afternoon. The
`/queue` residue in particular will grow again — an empty queue tonight is not a
finished job.

---

### 🔨 Books whose ISBN resolves to NOTHING — transcribed from photographs, 2026-08-13

⚠️ **Growing list, one root cause.** The owner is scanning and these keep landing:
the ISBN is real and printed on the book, and **every rung of the ladder returns
no answer at all** — so the scan row has no title, no author, and `isAddable`
refuses it. Children's board books, publisher-branded, are the whole population.

**Transcribed off the owner's photographs, so this survives the books going back
on the shelf.** Enter via `/add?mode=type` ("Type a title"), which needs no lookup.

**"Who Goes Roar?"** — a tabbed board book of dinosaur sounds
| field | value |
|---|---|
| ISBN13 / ISBN10 | **9781836422808** / 1-83642-280-6 |
| publisher | **Make Believe Ideas** (make believe ideas ltd, Berkhamsted, Herts UK · 557 Broadway, New York) |
| copyright | 2019 · $4.99 US / $6.99 CAN |
| illustrator | **Shannon Hays** — the ONLY credit on the book |
| author | ⚠️ none named. Publisher-as-author, per the catalog's convention (*Scholastic* #141, *Bendon* #137) |

**하츄핑의 눈물** — Korean *Catch! Teenieping* tie-in
| field | value |
|---|---|
| ISBN | **9791165384678** (979-11-6538-467-8) · 15,000원 |
| franchise | 캐치! 티니핑 (Catch! Teenieping) |
| series badge on cover | **하츄핑 마음 동화 2** — so volume **2** of that series |
| credits | 원작·그림 **SAMG** · 엮음 **아이휴먼 편집부** (compiled by the iHuman editorial dept) |
| publisher | **아이휴먼 / iHuman** |

⚠️ **Open question, and it decides how these two file together:** the catalog
already holds **#195** — *슈팅 스타 캐치! 티니핑: 약속 의 오로라핑*, ISBN
9791165384548 — under series **마음을 채우는 동화**. The new book's cover says
**하츄핑 마음 동화**. Are those the same series or two different ones? Filing them
together on a guess would merge two series; filing them apart would split one.
Under research 2026-08-13; **do not resolve by guessing the Korean.**

⚠️ Also note **#195 is on the cover-photo pull list** — do not confuse the two
Korean books, they are different ISBNs (…4548 vs …4678).

---

### ☑ The Autumn Publishing 6-book set — ALL SIX ARE IN THE CATALOG (re-measured 2026-09-05), 2026-08-13

✅ **Corrected 2026-09-05 (AUD-library): this section still read `🔨 in
flight` and the work is done.** Measured against production `library-catalog`:

```sql
SELECT COUNT(*) FROM edition WHERE isbn13 IN
 ('9781839035920','9781839035944','9781839035906',
  '9781839035951','9781839035937','9781839035913');
```

→ **6**. All six set-internal ISBNs from the table below now exist as edition
rows, so they were typed in as this section instructed.

⚠️ **NOT verified:** the author convention (`Autumn Publishing`), the series
line (*My First*), the edition/print year, or whether each has an owned copy —
only that six editions carry those six ISBNs. ⚠️ The transcription below is
still the only record of the facts printed on the books, so it stays.

The original entry follows.

⚠️ **Read the back covers: "Sold as part of a set, not for resale."** These are
set-internal ISBNs. No retailer lists them individually, so **every rung of the
ISBN ladder returns nothing** — not a wrong answer, no answer. The scan row gets
no title and no author, so `isAddable` refuses it and the row has only *Edit* and
*Not wanted*. This is the same gate as the authorless books, one step worse.

**They must be typed in** — `/add?mode=type` ("Type a title"), which needs no
lookup. Transcribed from the owner's photographs of the fronts and backs, so this
survives even if the books go back on the shelf:

| Title | ISBN-13 |
|---|---|
| My First Farm Animals | 9781839035920 |
| My First Toys | 9781839035944 |
| My First Things That Go | 9781839035906 |
| My First Wild Animals | 9781839035951 |
| My First Ocean Animals | 9781839035937 |
| My First Food | 9781839035913 |

Common facts, all read off the books: **Autumn Publishing**, an imprint of Igloo
Books Ltd (owned by Bonnier Books, Sweden), **Third Edition, June 2025**, board
books with polyurethane-foam covers, series line on the covers is **My First** —
which is already a series in this catalog.

⚠️ **Author: `Autumn Publishing`.** No person is credited anywhere on these books.
That is the catalog's existing convention for publisher-branded board books —
*Scholastic* on #141, *Bendon* on #137 — not a placeholder.

---

### ⚠️ #174 *I Love You, Little Bear* — the author on file is probably another book's

Owner: *"the publishing company editorial stuff wrote it together… use the
publisher as the author."* They are right, and it is worse than a blank.

Researched 2026-08-13: **at least four different books share this exact title** —
Claire Freedman's, Angela Navarra's, a Scholastic edition, a Phoenix
International edition — and **none of them carries our ISBN 9781472327314**. So
the `Judi Abbot` currently in `work.authors` was almost certainly lifted from a
*different book of the same name*, which is precisely the failure
`docs/info/research-and-gaps.md` warns about.

The edition's publisher is **Parragon Books**, consistent with the `978-1-4723`
prefix. That is the honest attribution.

⚠️ **Blocked on the same guard as the title:** `WorkFields` deliberately cannot
reach `authors`, because `work_key` derives from it. #174 has **no reviews on
either site**, so the key move is harmless here — which is exactly the
"gated on no-review-join" design in the item below.

---

### ⏸️ The AUDIOBOOK catalog's half of "edit any detail + an audit log" — 2026-08-13, still open

**The library half is DONE** — built 2026-08-12/13, live on both instances,
measured 2026-09-07 (`change_log` 1,728 rows on main / 3,978 on padhard; one
authorless work on each). The whole section moved WHOLE to
[`DONE.md`](DONE.md), which carries the measurement and the two deliberate
departures from its own sketch.

What is left is the sibling, and it is the owner's ask verbatim: *"Audiobook
catalog will need this as well."* ⚠️ **A separate item in a separate repo** —
nothing in `library_catalog` touches it. The design of record for BOTH sides is
[`info/edit-and-audit-design.md`](info/edit-and-audit-design.md) §8: the
`change_log` DDL and the key-move rules cross the boundary, the tables never do
(`PLATFORM.md` §2.2). The DDL to copy is
`migrations/0120_change_log_and_authorless.sql`; the sentinel itself
deliberately does **not** cross, because `?unknown` never reaches Firestore by
construction.

⚠️ **Blocked on a prior question, not on effort.** `PLATFORM.md` §2.4 says the
audiobook catalog is pipeline-fed and read-only — *"not a temporary state"* —
and its edit surface today is the `edit_overrides` CLI writing a **git-tracked**
`scripts/catalog_overrides.json`, so git history already is its audit log. The
design's answer (§8) is that it applies this DDL **when it gains a real editor**,
not before. So the item that actually needs an owner is *"does that catalog get
a real editor?"*, and until it does there is nothing to build there.

⏸️ **PARKED by the owner 2026-09-07** ("Park", item 118 of the open-items
survey). Nothing is scheduled on either side; re-raised only at a
deferred-items review or when the audiobook catalog gains a real editor.

---

---

## Blocked — the live list

| | Item | Blocker | Who clears it |
|---|---|---|---|
| ⏸️ | **BackerKit `nbaslamking@gmail.com` is not signed in** | The browser holds `aim.com`, which has only *Words of Radiance*. The gmail account has at least the DCC Croc Box and probably more. ⚠️ **Never sign in on the user's behalf.** | User — said "we will do nbaslamking@gmail.com next" |
| ⏸️ | **Four universe calls held for verification** | Will Wight (Cradle, The Last Horizon) — the author has *hinted* at a multiverse and nothing is established; Turncoat's Truth; Cultivating Chaos + The Axe Falls; Tailored Realities. All recorded in `_refused` in the shared list so they are not re-litigated. | User |
| ⏸️ | **Two series stay hedged at AUDIO?, and cannot be fixed by code** | *Arcane Pathfinder* (we hold 5, audio has 1–4) and *Legion* (we hold 1–2, audio has only the omnibus at rung 4). No volume is owned in both formats, so nothing can corroborate the numbering. ⚠️ Loosening the matcher would turn a hedge into a lie. | User — a purchase, or nothing |
| 💤 | **~100 physical books unscanned** | Standing backlog, **explicitly not a blocker**: *"Don't wait for books to be scanned to move on."* A book missing from the catalog usually means unscanned, ranked above "not owned" and well above "bug". | User, over time |
| ✅ | ~~**Percy Jackson covers: no per-book images exist**~~ | **Answered and built.** User: *"use the marketing image now but put a label on them."* Migration `0040` sets all five to the plain-background lineup and flags them `cover_status = 'standin'`, so they wear the picture **and** stay on the "Cover needed" list. ⚠️ The five identical URLs are deliberate — nothing may dedupe them. Selected by `edition_name`, not by id. | Done |
| ⏸️ | **Two books claim contradictory series** | #213 *Secret Ingredient* records series "The Pengrooms"; #215 *Pengrooms* records "Pringle & Finn". Both by Paul Castle, both auto-filled, both sourced — and they cannot both be right. **Both now carry a `work_watch` row**, so they wear a **Check** mark and appear under `Needs → To check`. The question is recorded; it still wants the user's eyes. | User — said they will verify later |
| ⏸️ | **Three books the model refused to identify** | #141 *Touch and Explore* (Scholastic), #160 *Bizzy Bear* (Nosy Crow), #174 *I love you, little bear* (Judi Abbot) — bare **series-line** titles, so a lookup returns the range rather than the book. Declining beat guessing. ⚠️ **CORRECTED 2026-08-13: the “ISBNs did not resolve” premise was FALSE for #141 and #174** — the API resolves both; only *searching* the ISBN fails. **Re-running DOES help when it queries the API rather than the web**; a subtitle also helps — e.g. *Bizzy Bear: Fire Rescue*. | User, from the covers |
| ⏸️ | **4 works have no cover any rung can reach** | A Paw Patrol shaped board book, *Home Sweet Home*, a Korean Tinyping board book, *The Nightmare Before Christmas*. **There is now a way in**: the book page's Cover panel accepts a link to any image, verified before storing. Uploading a *file* additionally needs the R2 binding below. | User — paste four links |
| ✅ | ~~**Cover file upload needs an R2 binding**~~ | **Done 2026-08-11.** Bucket `library-covers` created, `COVERS` binding + `COVERS_BASE_URL` wired, deployed `0ab1e18e`. ⚠️ The hostname is **`bookcovers.heygabi.ai`, not `covers.heygabi.ai`** — that one is already attached to the sibling's `audiobook-covers` bucket, and a custom domain belongs to exactly one bucket. Checked before choosing. Still worth adding a Cache Rule (`bookcovers.heygabi.ai/*` → Edge TTL 1 year); safe because object names hash the file contents, so a replaced cover is a different URL. | Done |
| ✅ | ~~**Barnes & Noble was never imported**~~ | **Found 2026-08-11 while answering "what's labelled deluxe edition".** The scan was staged on 2026-08-10 and never imported, because the only importer was for pledges and rightly refused a shop order — so **zero of its 7 books were in production**. `scripts/import-shop-orders.mjs` is the missing half. Now: **3 owned, 4 preordered**. ⚠️ This is also why the preorder tag had never rendered — it was correct all along with nothing to show. | Done |

### Answered by the user 2026-08-11

- **Percy Jackson set confirmed** — and independently verified: the group photo
  on the Illumicrate page shows exactly *The Lightning Thief*, *The Sea of
  Monsters*, *The Titan's Curse*, *The Battle of the Labyrinth*, *The Last
  Olympian*. No longer an assumption.
- **Words of Radiance "+ Books" is solved.** The leatherbound shipped as **two
  physical volumes**, because the book is too large to bind as one. So it is one
  edition delivered as two objects — not two different books, and not a mystery.
- **"DCC RPG + Unstoppable" — dropped.** The user says it is a D&D book, so the
  whole pledge belongs to the board game catalog. Nothing to split out, and no
  work should be minted. Removed from Blocked entirely.
- **The `/todo` page must NOT be public.** It stays built and pushed but
  undeployed. heygabi.ai has no auth and never will, so if it is wanted live it
  has to move to a host that does — the catalog sites already sit behind
  Firebase sign-in.

### Cleared since the last revision

- ~~Main checkout dirty with unclaimed manager-role work~~ — it was the
  people/roles feature from earlier in the session; it committed itself as
  `a138019` + `c75d174`.
- ~~Deploy blocked by a dirty tree~~ — main is clean; five branches merged.
- ~~Barnes & Noble sign-in~~ — done, scanned, complete.
- ~~Kickstarter password verification~~ — user fixed; all 62 pledges enumerated.
- ~~Indiegogo sign-in~~ — done; only 3 pledges exist.
- ~~Worktrees typechecking against the main checkout~~ — no `node_modules` in a
  worktree made Node resolve `@lc/core` upward. `npm install` in the worktree
  fixes it. All five agents confirmed.

---

---

## ☑ Crowdfunding rescan — COMPLETE 2026-08-11 (14 unrecorded pledges found) — ☐ four owner questions left

⚠️ **Corrected 2026-09-05 (AUD-library): the heading said `IN PROGRESS` and
its own body says `COMPLETE` three paragraphs down** (*"Result — 14 unrecorded
book pledges. COMPLETE."*, with all four accounts ticked). What is left is the
**Still needs the owner** paragraph at the foot: the Realmkeeper Set's volume
count, what the two Grimoire "Legendary Book Box" tiers contain, whether
*Unstoppable* is the published title, and what "+ Books" meant in the Words of
Radiance tier. ⚠️ Its closing line *"Nothing has been written to the
database"* was NOT re-measured by this audit.

The owner: *"I'm feeling dodgey about our scanned material from kickstarter and
related sites. Let's just do a full rescan and present me the list for
verification. Do a thorough reading not just high level."*

They are right. **Kickstarter shows 1 active + 61 successful pledges; the
database holds 11 pledge items.**

⚠️ **The list view paginates — there is a "Show more pledges" button and it must
be clicked until exhausted.** A first pass read only the visible 10 and would
have reported a fraction as if it were the whole.

Already visible and **not** recorded: *Raze & Ruthless: The Grimoire Editions*
($190, Legendary Book Box, uniquely numbered), *Regicide & Rexus: The Grimoire
Editions* ($164), *Tamer: King of Dinosaurs Book 11* ($90, signed paperback),
*Worlds Beyond Number: The Official Graphic Novel* ($435).

Scope: books only; board games belong to the sibling catalog but get listed as
excluded so the judgement can be checked.

### Result — **14 unrecorded book pledges**. COMPLETE. Report in the session scratchpad.

| account | coverage |
|---|---|
| Kickstarter | ✅ 61 successful + 1 active, after "Show more pledges" ×5 |
| Indiegogo | ✅ all 3 pledges; 2 are books |
| BackerKit `aim.com` | ✅ Pledges (1, no pagination) + Surveys p1+p2 + Active + Digital rewards |
| BackerKit `gmail.com` | ✅ Pledges (4) + Surveys Completed p1+p2 + Active p1+p2 + Digital rewards |

⚠️ **Two pagination traps.** Kickstarter renders 10 of 61 by default; **every**
BackerKit survey list is `1 / 2`. Trusting the first screen would have reported
a sixth of the truth. Look for pagination on every list, every time.

**The finds:** Completionist Chronicles **1–5 in physical Grimoire editions**
(*Ritualist* box SHIPPED) · **Tamer 1–10 in paperback plus 11 on preorder** —
the book-7 tier was "WHOLE SERIES SIGNED PAPERBACKS", confirmed by the owner,
and no hardcover exists · **Beneath the Dragoneye Moons Complete Realmkeeper
Set** ($670, shipped) · *Worlds Beyond Number* graphic novel · *Monster Empire 2* ·
*Ascend Online Book 1* · and from Indiegogo **Space Knight 5 and 6** — which is where the
existing unattributed Space Knight EPUBs came from. ⚠️ The owner confirms print
copies exist and they own **Space Knight 1–9**, so that is 9 paperbacks, not 2.

**Tamer audio, settled by the owner 2026-08-12:**

| Volumes | Audio | Note |
|---|---|---|
| 2–6 | **not owned** | Confirmed correct — a real gap, not a filing error. Stop re-checking. |
| 11 | **owned** | ⚠️ But **BookFunnel will not serve the download at this time**, so no m4b exists locally and the audiobook catalog cannot see it. |

⚠️ Tamer 11 is the case the schema handles badly: *owned but unobtainable*. It
is not a gap to chase and not a file the pipeline can ever acquire — any audit
that walks the library will keep reporting it missing. Treat a future "Tamer 11
audio missing" finding as already answered, and retry BookFunnel occasionally
rather than the acquisition pipeline.

⚠️ **Nothing has been written to the database.** The owner asked to verify first.

Still needs the owner: how many volumes in the Realmkeeper Set; what the two
Grimoire "Legendary Book Box" tiers contain; whether *Unstoppable* is the published title; and what "+ Books" meant
in the Words of Radiance tier — that order detail refused to open twice.

---

## Staged, waiting on the user to run — 2026-08-10

All dry-run and verified against production. **Nothing below has been written.**
Every one needs `LC_AUDIOBOOK_ROOT` only where noted, and all are idempotent.

Run **in this order** — the first is free and the second deliberately skips what
the first fixes.

```bash
# 1. Lift 12 stranded edition covers onto their works. No network.
node scripts/backfill-work-covers.mjs --remote --commit

# 2. Fetch the 20 covers Google Books holds. ~2 min, free (keyed).
npm run backfill:missing-covers -- --remote --commit

# 3. Three asserted audiobook aliases: Tamer 9, Tamer 10, The Primal Hunter.
LC_AUDIOBOOK_ROOT=C:/Users/nbasl/OneDrive/Documents/vs-code-repos/bookbuddy/audiobook_catalog \
  npm run seed:audiobook-aliases -- --remote --commit

# 4. Re-run the audiobook match so the Tamer fix and the aliases both land.
LC_AUDIOBOOK_ROOT=C:/Users/nbasl/OneDrive/Documents/vs-code-repos/bookbuddy/audiobook_catalog \
  npm run backfill:audiobooks -- --remote --commit
```

⚠️ **Step 4 rewrites `audiobook_holding`.** It marks the five wrong Tamer rows
and the wrong Primal Hunter row `stale_at` rather than deleting them (migration
0003's rule), and writes the correct rows for Tamer 7–10. Expect **six fewer
false claims** and the honest total to land near 45.

### Optional and **paid** — not run, gate separately

```bash
# ⚠️ COSTS MONEY. ~6c/book × 25 books ≈ $1.50, estimated from list prices.
npm run backfill:missing-covers -- --remote --llm            # dry run first
npm run backfill:missing-covers -- --remote --llm --commit
```

Yield is **unmeasured** — no sweep has been run. Every URL it proposes is fetched
and size-checked before it can be written, so the failure mode is "found
nothing", not "stored a dead link".

---

## Open work, not blocked

| | Item |
|---|---|
| 🔨 | **Keep GitHub current** — the user permits pushing straight to `main` while this site is pre-release, *provided a rollback id is recorded*. Contrast the board game catalog, which has real users now and where changes are "more damning". |
| 💤 | **Cross-project TODO page on heygabi.ai** — all projects, tagged one/some/all/landing. Explicitly deferred: "we will swap to it later". |
| 💤 | Gamefound — excluded, no books. |

---


---

## 🔍 AUDIT 2026-08 — confirmed findings

Ranked CRITICAL + HIGH items from the 2026-08 review/verify audit
(`wf_69d2365f-d02`, 14 units, 97 candidate findings). Full severity-ranked
list including MEDIUM/LOW: [`docs/info/audit-2026-08-findings.md`](info/audit-2026-08-findings.md).

✅ **Corrected 2026-09-05 (AUD-library) — the thirteen ✅ findings below say
"FIXED on `feature/audit-fixes-library`", and that branch framing is stale:
it is MERGED and SHIPPED.** Measured: `git branch --merged main` lists both
`feature/audit-fixes-library` and `feature/peer-token-secret`, **no branch in
this repo is unmerged**, and `docs/deploys.log` carries eleven deploy PAIRS
since 2026-08-25 — the most recent `2026-09-04T17:06Z` (MAIN `005a4e48` /
friend `6d6e74de`). So every ✅ row below is on BOTH live instances, not
sitting on a branch. ⚠️ Individual rows were NOT re-exercised against the live
system; what was verified is that the code shipped.

🟡 **The CRITICAL PEER_TOKEN item below is FIXED-IN-CODE AND DEPLOYED**
(`feature/peer-token-secret`, 2026-08-24, merged): the plaintext `token` was
removed from both `PEERS` entries and the outbound `X-Peer-Token` now reads the
`PEER_TOKEN` secret. ✅ Verified 2026-09-05: `grep -c 'token *=' apps/worker/wrangler.toml`
returns **0**, and `PEER_TOKEN` is read in `env.ts`, `lib/peer-push.ts` and
`routes/peer.ts`.

🔴 **OWNER ACTION STILL REQUIRED, and the code fix does NOT close it:** rotate
`PEER_TOKEN` to a fresh value on **both** workers (`wrangler secret put
PEER_TOKEN`, main and `--env friend`, same value), then deploy both. **Until
that rotation happens the OLD value is still valid and is still readable in
this public repo's git history** — removing it from the working tree does not
remove it from history. ⚠️ This audit could not verify whether the rotation has
happened: a Worker secret cannot be read back. See the findings doc's top
section.

## 🟡 [CRITICAL] The live cross-instance peer shared secret is committed in plaintext, twice, in a tracked file on a …

**Where:** `apps/worker/wrangler.toml:203` (3 units: worker-scanjobs-isbn-enrich, infra-deploy-migrations-ci, worker-research-donor-peer)

**Status:** 🟡 FIXED-IN-CODE on `feature/peer-token-secret` (2026-08-24) — plaintext `token` removed from both `PEERS` entries; outbound `X-Peer-Token` now reads the `PEER_TOKEN` secret; `parsePeers`/`PeerConfig` no longer carry `token`; incoming auth unchanged. Covered by tests. **Owner-pending to actually close the leak:** (1) `wrangler secret put PEER_TOKEN` a FRESH value on BOTH the main worker and the friend/`padhard` worker (same value); (2) deploy both. Until deployed, the old leaked value stays valid. Optionally purge history (BFG/`git filter-repo`).

**Claim:** The live cross-instance peer shared secret is committed in plaintext, twice, in a tracked file on a PUBLIC GitHub repo — and it authenticates a route that wipes and rewrites `peer_holding` on both instances.

**Fix:** Rotate PEER_TOKEN via `wrangler secret put`, remove the plaintext value from both PEERS entries in wrangler.toml, and read it from a Worker secret at runtime instead of a tracked [vars] literal.

**Source:** 2026-08 audit, see `docs/info/audit-2026-08-findings.md`

> ✂️ **2026-09-06 (W13-LIB):** the 🚩 HIGH audit finding *"The LibraryThing rung
> applies NO author gate and NO title-similarity gate…"* moved **WHOLE** to
> [`DONE.md`](DONE.md). Its own **Fix** line offered an OR and the second branch
> was taken: the rung stamps `source: 'librarything'` (migration **0420**,
> applied to BOTH databases) and the file's Safety section now names rung 2.5 as
> the explicit exception rather than claiming a ≥0.80 gate protects every write.
> **The data correction is a no-op — 0 rows to fix on either instance**, measured.
> The residue (no author gate, `similarity` hardcoded `1.0`) is **`KI-18`** in
> [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md), because it is tolerated by design, not
> in flight.
