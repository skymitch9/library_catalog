# Second Library Instance (friend) — Access Reference

> **Audience:** Claude sessions. **Status:** TRACKED — no secret values here.
> Last verified: **2026-12-08** — ONLY the `DONOR_URL` lines, read against
> `apps/worker/wrangler.toml` (the donor is now a list; main has had a
> `DONOR_URL` since 2026-08-19, so three statements that it had none were
> corrected). Nothing deployed and nothing live was measured for this entry.
> Last verified before that: **2026-09-05** — ONLY the federation rows: the `INDEX_PUSH_TOKEN`
> section below (rewritten — the code half shipped and both instances were
> deployed that afternoon) and the wrangler-nag gotcha (re-read against
> `apps/worker/wrangler.toml`: the nag is gone, `INDEX_URL` is on both envs).
> ⚠️ **The secret itself was NOT set and the first push was NOT made by that
> build** — those are the conductor's, and nothing on this page claims they
> happened. Nothing else was re-measured on 2026-09-05.
> Last verified before that: **2026-09-03 (second entry that day)** — ONLY the "Migrate her
> D1" row: migration `0450_audiobook_match_review.sql` was applied `--remote` to
> BOTH databases that afternoon (`library-catalog` ✅, then `library-catalog-2nd`
> ✅). ⚠️ The code that reads that table is committed and **NOT deployed** to
> either instance; the migration is additive and safe ahead of it.
> Also verified 2026-09-03 — ONLY the two signed-editions sweep rows in the
> Commands table below. Both were run against her D1 that day: the default mode
> at 14:19 (dry run, then `--commit`, then a re-run proving 0 matched) and
> `--strip-word` at 14:31 (dry run only — **0 matched on hers**, which is why
> only MAIN was committed in that mode). ⚠️ **Nothing else on this page was
> re-measured on 2026-09-03**; everything below still carries its 2026-08-25 (or
> older, where noted) measurement.
> Last verified before that: **2026-08-25** — her secret NAMES were re-read **twice** that
> day (`npm run secret:list:friend`: seven in the morning, **nine** after the
> owner set her two machine-route tokens by hand), the "one command for BOTH
> instances" work landed, and the pipelines learned to target her.
> ⚠️ NOT re-verified that day: the D1 id, the R2 bucket
> URL, her `app_user` role, and everything in the estate-identity section below
> — those still carry their 2026-08-17 measurement. ⚠️ **Neither pipeline has
> been RUN against her**: the sibling link's friend half and
> `import:ebooks --friend` are both shipped-but-unexercised.
> The 2026-08-17 revision applied estate credentials catalog findings F-5, F-6
> and F-8: her estate identity is `library2`, and the "no Anthropic key /
> donor-only" claims were corrected. Built and deployed 2026-08-16, when the
> hostname settled to `padhard.heygabi.ai` and the donor-first sweep landed.
> Design: `catalog-platform/docs/info/friend-ingest-design.md` (read-only).

The friend's catalog: **the same Worker code, its own data**. One repo, one
build, two wrangler targets. Everything instance-specific lives in
`apps/worker/wrangler.toml` under `[env.friend]`.

## What exists

| Thing | Name / value | Notes |
|---|---|---|
| Wrangler env | `[env.friend]` | Worker deploys as **`library-catalog-friend`** |
| Hostname | `padhard.heygabi.ai` | **Settled 2026-08-16** (owner decision, replacing the temporary `sam.heygabi.ai`). Still the ONLY name allowed to change. Changing it again: edit the `[[env.friend.routes]]` pattern, add the new host to Firebase Authorised domains, `npm run deploy:friend` |
| workers.dev | `library-catalog-friend.bgc-worker.workers.dev` | Works regardless of the custom domain |
| D1 | `library-catalog-2nd` | id `9dcf4af9-d1a2-4de4-adcf-ac7eea77f1c8`, WNAM, created 2026-08-16. Identity-neutral name on purpose |
| R2 covers | `library-2nd-covers` | Public dev URL enabled: `https://pub-6521c378bf4b4ac3b17d5ac898832819.r2.dev` = her `COVERS_BASE_URL`. r2.dev is rate-limited/uncacheable — swap for a bucket custom domain + 1-year Cache Rule when her hostname settles (edit one var, redeploy) |
| Estate | `ESTATE_CHECK = "enforce"` (same as main) | ⚠️ Inert until `ESTATE_APP_TOKEN_LIBRARY2` is set on HER env — gate logs `estate_config_unset`, behaves as off, new sign-ins land `pending`. **Not `_LIBRARY` — the name changed 2026-08-17, see the estate-identity section below** |
| Estate identity | `ESTATE_APP = "library2"` in `[env.friend.vars]` | ⚠️ **She is her own estate consumer** — one of the five in the auth Worker's `CONSUMER_APPS`, paired with the `vis_library2` column. Fixed 2026-08-17 (credentials catalog F-5): the app id was hard-coded `'library'` in `gate.ts`, so this Worker asserted the MAIN library's identity. Full section below |
| Default role | `member` (posture default) | The flip to `moderator` is ONE line in `[env.friend.vars]`: `ESTATE_DEFAULT_ROLE = "moderator"` — a PAUSED owner decision, access-increasing, never a side effect. Read by `resolveDefaultRole` in `packages/estate-auth/src/gate.ts`; only member/contributor/moderator accepted, garbage falls back to member and flags itself in the tail line |
| 🤖 GABI (conversational fixer) | `GABI_PANEL = "on"` in `[env.friend.vars]` — **HER INSTANCE ONLY**; the main one is `"off"` | ⚠️ **PHASE 0 IS READ-ONLY.** GABI can look things up (find a book, read one, list gaps, list recent changes) and can change NOTHING; the allowlist is `@lc/core`'s `GABI_TOOL_NAMES` and a test fails the build if a write tool is added. ⚠️ The var gates the ROUTE as well as the panel — `POST /api/gabi/turn` answers a worded **404** where it is off (disabled-not-open, the `EBOOK_INGEST_TOKEN` idiom), never 403. Unset = off. Spends HER `ANTHROPIC_API_KEY`, ~1.4–1.8¢ per short conversation (measured 2026-08-17). Design: [`../info/gabi-fixer-design.md`](../info/gabi-fixer-design.md) |
| Her role, for GABI | ✅ **`owner` since 2026-12-08** (owner order: *"make sure Samantha is an owner of the padhard library"*; `UPDATE app_user` id **1** "Samantha Hardman", approved_by 2, with a `change_log` row — measured after). ~~**`admin`** — MEASURED 2026-08-17 (`SELECT role FROM app_user` on `library-catalog-2nd`, id 3, approved)~~ ⚠️ **id 3 was WRONG**: id 3 is Solomon Hardman (`admin`); Samantha is id 1 — re-read 2026-12-08 | `admin` holds `runResearch`, which is what the turn route gates on, so the panel is visible to her. ⚠️ It is a grant to HER ACCOUNT, not a property of the instance — `ESTATE_DEFAULT_ROLE` is still unset, so anyone else signing in there lands `member` and sees no panel at all |

## 🆕 ONE command for BOTH instances (2026-08-25)

Owner ask: *"we should do something so we dont need to always do different
things for these 2 libraries."* The `:friend` twins all remain for one-off use;
these run **main first, then her, stopping on the first failure**.

| Do | Both instances |
|---|---|
| Deploy | `npm run deploy:both` |
| Migrate D1 | `npm run db:migrate:both` |
| Push the SHARED secrets | `npm run secrets:push:both` (add `-- --dry-run` first) |
| Any backfill | `npm run for-both -- backfill:covers -- --remote --commit` |

- `deploy:both` and `db:migrate:both` are `scripts/for-both.mjs`, which runs the
  npm script and then its `:friend` twin. Each half keeps its own
  check-clean / deploy-guard / deploy-done, and the **shared `.deploy.lock`** is
  taken and released once per half — sequential, so it never self-blocks.
- ⚠️ **It does not roll back.** If the friend half fails after main succeeded,
  the instances are out of step and the runner says so in those words. Fix and
  re-run; a runner that un-deploys a good deploy would be worse.
- ⚠️ **It commits `docs/deploys.log` between the halves, and nothing else.**
  Found the first time `deploy:both` ran (2026-08-25): main's `postdeploy`
  appends to that log, which makes the tree dirty, which makes the friend half's
  `check-clean` refuse — a circular requirement, because the deploy is what
  writes the file. The runner commits **that one path only**
  (`git commit -- docs/deploys.log`, never `git add -A`, index untouched, so it
  is safe beside another agent's work in progress). If anything ELSE is dirty it
  **stops** and tells you to run the remaining half by hand.
  ⚠️ `check-clean.mjs` was deliberately **not** relaxed: teaching a deploy guard
  to ignore a path would apply to every deploy for ever, and committing a log
  `deploy-done.mjs` already asks you to commit costs nothing.
  The LAST half's line is left uncommitted for you — commit it after.
- For backfills there is no twin, so `for-both` runs the same script three
  times: as given, with `--friend`, then with `--bamie` (2026-12-18; deploy and
  migrate reach bamie through their `:bamie` twins). It refuses before anything
  runs unless the script is cleared in `scripts/lib/instances.mjs`
  (`EVERY_INSTANCE_SCRIPTS`, which also says why the owner's-data backfills
  are not) and `--remote` is given. Each run must prove through
  `LC_D1_REACH_LOG` that it reached its own database, or the runner stops
  (exit 3). The summary prints queries / rows / write statements per instance.
  ⚠️ `scripts/lib/d1.mjs` refuses any script that reads `--friend`/`--bamie` and
  then hands d1 a target without it. Until then 44 call sites passed a bare
  `{ remote }`, so their `--friend` runs read and wrote MAIN.
- ⚠️ **`--both` was NOT added to `parseFlags()` in `scripts/lib/d1.mjs`** —
  every backfill reads one flags object and makes one pass, so a `--both` there
  would need the same loop copied into ~15 scripts. The loop lives in one place
  instead. `scripts/for-both.mjs` carries the full argument.

## 🆕 Running the PIPELINES against her (2026-08-25)

⚠️ **Turning her machine routes on was only half the job.** `EBOOK_INGEST_TOKEN`
and `AUDIOBOOK_MAPPING_TOKEN` were set on padhard by hand on 2026-08-25 (owner
decision: he and padhard **share one audio and ebook pool** — *"they're already
pre-mixed with mine; they should count as she owns them too"*). An open route
that nothing calls does nothing, so both pipelines had to learn to target her.

| Pipeline | Reaches her by | State |
|---|---|---|
| **Audiobook holdings** (`backfill-audiobook-holdings.mjs`) | `audiobook_catalog`'s STEP 11 now runs **main, then `--remote --friend --commit`** | ✅ shipped 2026-08-25, ⚠️ **never run live** |
| **Ebook import** (`scripts/import-ebooks.mjs`) | `--friend`, a new alias for `--api https://padhard.heygabi.ai` | ✅ shipped 2026-08-25, ⚠️ **never run against her** |

### The ebook importer

```
npm run import:ebooks -- --friend                      # dry run against padhard
npm run import:ebooks -- --friend --commit             # …and write
npm run import:ebooks -- --commit --api https://padhard.heygabi.ai   # the long form
```

- `--friend` is **an alias, not a mode**: same manifest
  (`audiobook_catalog/site/ebooks.json`), same `EBOOK_INGEST_TOKEN`, same code
  path. One shared pool means both instances are readers of the SAME manifest.
- An explicit `--api` still **wins** over it — which is how you reach
  `https://library-catalog-friend.bgc-worker.workers.dev` on a day this LAN is
  negative-caching the `padhard` subdomain (see Gotchas).
- ⚠️ **It moves the D1 half too.** The dry-run probe and `--prune` read the
  database directly, so `--friend` points those at `library-catalog-2nd` and
  **implies `--remote`** — there is no local copy of the second instance. An
  alias that pointed the HTTP half at padhard while the D1 half read main would
  be worse than no alias. Every message names the database it read.

### The audiobook sibling link (STEP 11, in `audiobook_catalog`)

`scripts/sync_to_drive.py`'s `_run_sibling_link()` runs this repo's
`backfill-audiobook-holdings.mjs` twice per cycle — main, then padhard. Before
this, **her 101 audio links existed only because somebody ran `--friend` by
hand**, which is the staleness STEP 11 exists to prevent, one instance over.

- ⚠️ `--friend` **requires `--remote`** (`scripts/lib/d1.mjs` refuses the pair's
  absence): both instances bind `DB`, so a local `--friend` run would rewrite
  MAIN's holdings while reporting on hers.
- Two D1 databases are **two failure domains**: each half reports its own line,
  a mixed outcome is a named **`partial`**, and a padhard failure never fails
  main's sweep.
- Turn the friend half off with **no code change**: `SIBLING_LINK_FRIEND=0`
  (`audiobook_catalog/app/config.py`, default ON).
- By hand, from this repo, either instance:
  `npm run backfill:audiobooks -- --remote [--friend] --commit`.

## Commands (each is the main instance's command + `:friend`)

| Do | Command |
|---|---|
| Deploy her instance | `npm run deploy:friend` (carries check-clean + deploy-guard + deploy-done exactly like the main deploy; `DEPLOY_HOLDER=<you>` as usual) |
| Migrate her D1 | `npm run db:migrate:friend` — shared `migrations/` dir, same files as main. **Migrate before deploy.** ⚠️ Silence from migrate is a failed migration — expect the checkbox table. **Latest applied to BOTH: `0450_audiobook_match_review.sql`, 2026-09-03** (main ✅ then hers ✅; additive — a new table only — so it was applied AHEAD of its deploy on purpose, and the pre-0450 code running against it is unaffected) |
| List her migrations | `npx wrangler d1 migrations list library-catalog-2nd --remote --env friend --config apps/worker/wrangler.toml` |
| One secret | `npm run secret:friend -- NAME` |
| List her secrets | `npm run secret:list:friend` |
| Bulk secrets | `npm run secrets:push:friend` — **since 2026-08-25 this WORKS**, and pushes only `SHARED_SECRETS` from the MAIN `.dev.vars`. ⚠️ There is still **no `.dev.vars.friend`** and there must not be one (credentials catalog F-6); the safety now comes from the list, not from the missing file. Per-instance keys (`ANTHROPIC_API_KEY`, every `ESTATE_APP_TOKEN_*`, `INDEX_PUSH_TOKEN`) are **refused** with a sentence saying what to run instead |
| Tail her logs | `npm run tail:friend --workspace @lc/worker` (or `npx wrangler tail --env friend --config apps/worker/wrangler.toml`) |
| Query her D1 | `npx wrangler d1 execute library-catalog-2nd --remote --env friend --config apps/worker/wrangler.toml --command "..."` |
| Sweep "Signed" out of her edition NAMES onto the copies — **clears the whole name** | `node scripts/sweep-signed-editions.mjs --remote --friend` (dry run) → `--commit`. **Applied to her once, 2026-09-03 14:19**: 63 editions normalised, 59 copies flagged, 1 row left for the owner (`docs/TODO.md`). ⚠️ **Never run this mode on MAIN** — its 20 matching names are real vendor prose ("Kickstarter signed paperback"), which migration 0050 says `edition_name` exists to keep. Both instances now match **0**, so a re-run is a no-op |
| The same sweep **keeping the rest of the name** — `--strip-word` | `node scripts/sweep-signed-editions.mjs --remote --strip-word` (dry run; add `--friend` for hers) → `--commit`. Removes only the WORD "signed", leaves `edition_kind` alone, and flags **every** copy of the work — linking one only where it is unambiguous. **Applied to MAIN once, 2026-09-03 14:33**: 20 editions, 16 names rewritten, 4 → NULL, signed copies 25 → 41, 5 rows to link by hand (`docs/TODO.md`). On **padhard it matches 0**, because the default mode had already cleared her names — that is the expected result, not a failure |

## How the guards stay two-instance-safe

- `docs/deploys.log`: her deploys append a **fifth field `env=friend`**; main
  lines keep the pre-instance four-field shape byte-for-byte.
- `deploy-guard.mjs` ancestry-checks against the last line **of the same
  instance** — the two Workers are separate artifacts, so main being ahead of
  her log line is normal, not a regression.
- The `.deploy.lock` is **shared across instances on purpose**: both deploys
  build into the same `apps/web/dist`, so concurrent deploys of *different*
  instances can still ship each other's half-built assets.

## Rollback

Same as main, with `--env friend`:

```
npx wrangler deployments list --env friend --config apps/worker/wrangler.toml
npx wrangler rollback --env friend --config apps/worker/wrangler.toml [<version-id>]
```

`docs/deploys.log` lines tagged `env=friend` are her rollback record. Her D1
is hers alone — no migration on her database touches the main instance's, and
vice versa.

## Secrets — names only, and who can set them

Her env holds **nine secrets** — names read from `npm run secret:list:friend`,
**re-measured 2026-08-25 (later that day)**: `ANTHROPIC_API_KEY` (**HER OWN
key**, see below), `AUDIOBOOK_MAPPING_TOKEN`, `DONOR_TOKEN`,
`EBOOK_INGEST_TOKEN`, `ESTATE_APP_TOKEN_DISCORD`, `ESTATE_APP_TOKEN_LIBRARY2`,
`GOOGLE_BOOKS_API_KEY`, `HARDCOVER_API_TOKEN`, `PEER_TOKEN`.

⚠️ **`AUDIOBOOK_MAPPING_TOKEN` and `EBOOK_INGEST_TOKEN` are the two new ones**,
set by hand on 2026-08-25 on the owner's decision that he and padhard share one
audio and ebook pool. **Her ebook-ingest and audiobook-mapping routes are
therefore LIVE**, where the 2026-08-17 revision of this section said they never
would be. They are `SHARED_OPT_IN` in `scripts/push-secrets.mjs`, so a bulk push
skips them unless `--enable NAME` is typed — that flag protects the NEXT
instance, not this one.

⚠️ The 2026-08-17 revision of this section said "four secrets" and named
`ESTATE_APP_TOKEN_LIBRARY` as dead weight. **That stale one was deleted
2026-08-25** on the owner's go (`echo y | wrangler secret delete
ESTATE_APP_TOKEN_LIBRARY --env friend`; wrangler 4.120 has no `--force`, it
wants a piped confirm), and live health still reports `configured: true`.

⚠️ ~~Deliberately never set: `INDEX_PUSH_TOKEN` (federation is phase 2 — and it
is a **per-SOURCE** bearer, so hers would be a `library2` token, never main's),
`INDEX_READ_TOKEN` (the read half of the index does not exist on either
instance).~~ — **both overturned.** `INDEX_READ_TOKEN` was set 2026-08-25 (the
read half is live on both instances). `INDEX_PUSH_TOKEN` is the section below.

### `INDEX_PUSH_TOKEN` — set 2026-09-05 (federation phase 2, the INDEX half)

Owner, 2026-09-05: *"in the universe and series tab it's not pulling Padhard
library"*. The CODE half landed and deployed the same day: `lib/index-push.ts`
pushes as `resolveIndexSource(ESTATE_APP)`, so this instance is source
**`library2`** — its own shelf on `index.heygabi.ai`, its own row in the index's
`/api/health`, and `detail_url`s that point back at `padhard.heygabi.ai` rather
than at the main library (that last one was a real bug: `source_id` is a
per-database `work.id`, so her row for id 7 pointed at main's id 7).

⚠️ **Still per-SOURCE, and still never main's value.** The index resolves the
pushing source from WHICH `INDEX_PUSH_TOKEN_<SOURCE>` matched, so it holds hers
as `INDEX_PUSH_TOKEN_LIBRARY2`. `scripts/push-secrets.mjs` refuses to send this
key in a bulk run and always will — that refusal did NOT weaken when the token
started existing; the reason was never "hers does not exist yet". Set it by
hand, one instance at a time:

```
npx wrangler secret put INDEX_PUSH_TOKEN --config apps/worker/wrangler.toml --env friend
```

**Verify, in this order:**

| Check | What it proves |
|---|---|
| `curl -s -D - https://padhard.heygabi.ai/api/health \| head -n 20` | `estate.app: library2` — the identity the push derives its source from. ⚠️ Health does **not** expose index config at all, so this is necessary and nowhere near sufficient |
| `curl -s -D - https://index.heygabi.ai/api/health \| head -n 40` | a `sources.library2` entry with non-zero `rows` and a recent `pushed_at`. **This is the real proof** |
| `https://heygabi.ai/universes/` | her books in the tabs — the owner's actual ask, and the only place the result is visible |

⚠️ **Until the secret is set, nothing happens and nothing is broken.** The push
requires `INDEX_URL` *and* `INDEX_PUSH_TOKEN` together; unset means one log line
per trigger and no request. Code before secret, the same safe order as
`ESTATE_APP_TOKEN_LIBRARY2`.

To force the first push rather than wait for a mutation or the hourly backstop:
`POST https://padhard.heygabi.ai/api/admin/index-push`, with a Firebase bearer
holding the **`manageUsers`** capability **on HER instance** (owner or admin
there — the same gate as the rest of that surface). Its response now names the
source it pushed, so a reply saying `library` from padhard would mean
`ESTATE_APP` is wrong.

⚠️ **The index side is a different repo.** `catalog-platform`'s index Worker
must accept `PUT /api/push/library2` and hold `INDEX_PUSH_TOKEN_LIBRARY2`
before any of this can succeed; a push into an index that does not know the
source gets a 401/404, logged and swallowed (fails soft, by design).

### ✅ padhard can now READ the index from a browser — 2026-09-06

⚠️ **The push half and the read half are different permissions, and this
instance had only the first.** Pushing is a bearer token; *reading* from a page
served on `padhard.heygabi.ai` is a **CORS** decision made by the index Worker's
`READ_ORIGINS` — and that list held the apex, library, boardgames and
audiobooks, and not padhard. So this site mounted `<estate-search>` (it runs the
same build as `library.heygabi.ai`) and the component could reach **neither**
`/api/catalogs` nor `/api/search` from here. It degraded in words rather than
erroring, which is exactly why nothing looked broken.

**Owner's explicit "Yes", 2026-09-06 00:5x Phoenix** — widening a CORS list is
access-increasing, so it waited for him. Shipped the same day from
`catalog-platform`: commit `4ef4816`, deployment
`a2ed0d67-2d8e-4391-854f-3895ae5bee02`, rollback
`04bef4e8-9842-4a11-a9ff-7bbd9aa52119`.

**Measured live 14:33Z** (`curl -s -D -`, never `-I` or `-o NUL`, which
misreport on these hosts):

```
curl -s -D - -o /dev/null -H "Origin: https://padhard.heygabi.ai" \
  https://index.heygabi.ai/api/catalogs
  → HTTP/1.1 200 · Access-Control-Allow-Origin: https://padhard.heygabi.ai
  → Vary: Authorization, Origin · Cache-Control: public, max-age=300
```

`/api/search?q=test` answers the same ACAO. Before the deploy the identical
request returned 200 with **no** `Access-Control-Allow-Origin` at all.

⚠️ **It widened which PAGES may ASK, not what is RETURNED.** Visibility is still
decided per-caller inside the index Worker: Samantha's rows still need
`vis_library2`, and an anonymous caller on this host sees exactly what an
anonymous caller on the apex sees.

⚠️ **`ebooks.heygabi.ai` is the same question and is still absent** — it was not
part of what the owner was asked, and needs its own "Yes". The exact list is
pinned by `catalog-platform/apps/index-worker/test/read-origins.test.ts`, which
parses `wrangler.toml` so a hard-coded copy cannot drift from the deployed one.

⚠️ **Not verified: nobody has loaded a page on `padhard.heygabi.ai` and watched
the search box populate.** The headers are measured; the browser is not. And
`sites/heygabi-home/public/assets/estate-search.js` — the canonical component,
copied into this repo — still carries a comment saying the call *"is refused by
CORS today"* on padhard, which is now wrong; correcting it is a synced-asset
change across three repos.

⚠️ ~~`EBOOK_INGEST_TOKEN` (her ebook surface is a 404 and stays one),
`AUDIOBOOK_MAPPING_TOKEN` (no audiobook pipeline)~~ — **both were set on
2026-08-25 and both routes are live.** The reasoning above was overturned by the
shared-pool decision, not by drift: the audiobook pipeline now sweeps her
instance too (STEP 11 runs `--friend`), and the ebook importer reaches her with
`--friend`. See "Running the PIPELINES against her" above.

### How a bulk push is safe now (changed 2026-08-25)

⚠️ Until 2026-08-25 the answer was **"there is no bulk path"**: `.dev.vars.friend`
does not exist, so `secrets:push:friend` refused. That was right about the
*risk* and wrong about the *remedy* — the risk was never the file, it was
pushing the keys that are HERS. `scripts/push-secrets.mjs` now classifies every
key instead:

| List | Meaning | Friend |
|---|---|---|
| `SHARED_SECRETS` | one value, two holders, by design | pushed |
| `PER_INSTANCE_SECRETS` (+ the `ESTATE_APP_TOKEN_` prefix) | each instance holds its own | **refused, always** |
| anything else | custody not decided | refused, with a sentence |

A key on both lists is a **startup error**, asserted at module load and covered
by `scripts/test/push-secrets.test.mjs`.

⚠️ **There is still no `.dev.vars.friend` and there must not be one** (credentials
catalog F-6). The friend push reads the MAIN `.dev.vars` and sends only the
shared subset. Creating a second file would be a deliberate custody change — a
second home for her key material, and a rotation path whose default is pushing
the OWNER'S keys onto HER Worker.

Values that must never sit in an allowlist still use the **drop-box line** in
the MAIN `apps/worker/.dev.vars` (paste → `npm run secret:friend -- NAME` →
blank the line). `ANTHROPIC_API_KEY_FRIEND_SAM` is the one in use; do not
rename it.

## ⚠️ Her estate identity: `library2`, not `library` (fixed 2026-08-17)

**What was wrong.** `packages/estate-auth/src/gate.ts` declared
`app: 'library'` in the posture and read a hard-coded `ESTATE_APP_TOKEN_LIBRARY`
— on **both** wrangler environments. One build, two Workers, one identity. So:

- this Worker knocked on `auth.heygabi.ai` wearing the **main library's** badge;
- `ESTATE_APP_TOKEN_LIBRARY2`, held on the auth Worker since 2026-08-16, was an
  **orphan** — a secret nothing in the estate ever presented;
- `vis_library2` (auth-worker migration 0007, `DEFAULT 0`, written expressly so
  that "another household's shelf" is granted **by hand**) described a door
  nobody knocked on.

Nothing failed, nothing logged wrong, no request 500'd. A hard-coded identity
is indistinguishable from a correct one until you ask which instance is
speaking — which is why the fix ships with an outside-observable signal.

**What it is now.** The identity is per-instance config in `wrangler.toml`:
`ESTATE_APP = "library"` at top level, `ESTATE_APP = "library2"` under
`[env.friend.vars]`. The app id also selects the **secret name** (`library` →
`ESTATE_APP_TOKEN_LIBRARY`, `library2` → `ESTATE_APP_TOKEN_LIBRARY2`), so the
estate's *one value, two holders, same name both sides* rule holds here too.
`packages/estate-auth/test/instance-estate-app.test.ts` fails on every way this
can regress, including re-hard-coding either half.

**⚠️ What this fix does NOT do.** It does not make `vis_library2` a gate. The
library gate refuses on estate `status` only (revoked / unreachable) — the
visibility array is cached and logged, never enforced, on either instance. So
asserting `library2` makes the directory *answer, attribute and log* for the
right consumer, and makes the column **meaningful to switch on**; it does not
by itself narrow who gets in. Gating on the array is a separate,
access-REDUCING decision.

### ⚠️ Finishing it: PIPE FIRST, DEPLOY SECOND

**As of 2026-08-17 the code is committed and the MAIN instance is deployed;
HER Worker is not.** That is deliberate, and the order matters:

1. **Pipe her bearer** — her env needs the `library2` value under its own name:

   ```
   npm run secret:friend -- ESTATE_APP_TOKEN_LIBRARY2
   # paste the SAME value the auth Worker holds as ESTATE_APP_TOKEN_LIBRARY2
   npm run secret:list:friend        # confirm the NAME is there (never the value)
   ```

   Setting it is inert while the old code runs — that build never reads the
   name — so this step changes nothing until step 2.

2. **Then deploy her** — `npm run deploy:friend`, from a **clean tree**.

⚠️ **Pipe-then-deploy has NO inert window. Deploy-then-pipe has one**, because
the new code looks for a name her env does not yet hold: her gate would log
`estate_config_unset` and behave as **OFF** — local auth only (Firebase + her
own role ladder), nobody locked out, nothing enforced — until the secret
landed. That inert failure is the deliberate safety property (a missing NAME
fails inert, where a wrong VALUE fails as a 401 the gate reports as
`estate_unreachable`), but there is no reason to spend it when the order is
free.

⚠️ **Clean tree is not optional for `deploy:friend`.** It builds
`apps/web/dist` from the WORKING TREE and uploads that directory — so any
concurrent agent's half-finished `apps/web/src` change ships to her site. This
is why the F-5 pass deployed main (tree verified clean at that moment) and
stopped: a second agent had `App.tsx` dirty. `predeploy:friend` runs
`check-clean.mjs` and will refuse; **do not reach for
`ALLOW_DIRTY_DEPLOY=1`** — take a `git worktree add <tmp> HEAD` checkout
instead, or wait.

**Verifying it — three levels, and only the third proves the value:**

| Level | Command | Proves |
|---|---|---|
| Identity | `https://padhard.heygabi.ai/api/health` → `estate.app` | she asserts `library2` and names `ESTATE_APP_TOKEN_LIBRARY2` |
| Config | same response → `estate.configured` | both halves are populated — **not** that the value is right |
| **Pairing** | `npm run tail:friend --workspace @lc/worker`, then a real sign-in | the line `"app":"library2"` with **`"src":"seen"`**. `"src":"none"` or `"stale_cache"` = the directory refused the bearer ⇒ wrong value, re-pipe |

⚠️ **`/api/health` IS EDGE-CACHED on both custom domains — measured
2026-08-17.** A plain fetch right after a deploy returned the PREVIOUS body
(no `estate` block at all) while `?cb=<random>` on the same URL returned the
new one. A post-deploy check without a cache-buster reads the old deployment
and looks exactly like a deploy that did not land. Always append a unique
query string, or hit the `*.workers.dev` host, which is not fronted by the
cache.

**Once the pairing is verified**, delete the stale name from her env —
`npx wrangler secret delete ESTATE_APP_TOKEN_LIBRARY --env friend --config apps/worker/wrangler.toml`.
Nothing reads it after this change, and a live credential nothing consumes is
one more thing a rotation will forget. ⚠️ Verify **first**: deleting it is the
only step here that is not free to get wrong.

**Rollback**, if her deploy misbehaves: `npx wrangler rollback --env friend
--config apps/worker/wrangler.toml` (list versions first with
`npx wrangler deployments list --env friend --config apps/worker/wrangler.toml`).
The previous version reads `ESTATE_APP_TOKEN_LIBRARY`, which is still set on
her env — so a rollback restores her exact prior behaviour, which is the second
reason not to delete that secret until the new pairing is proven.

`ANTHROPIC_API_KEY` history, all within 2026-08-16 late (three states in one
evening; the LAST one is current): (1) design said leave unset, scanPhoto
dark; (2) owner ordered a copy of HIS key as a stopgap, pushed from the main
`.dev.vars` (which turned out to hold it — it is the repo's documented
single-source-of-truth secrets file); (3) owner then minted **Samantha's own
key** and it replaced his the same night, pushed via the
`ANTHROPIC_API_KEY_FRIEND_SAM` drop-box line in `apps/worker/.dev.vars`
(paste → pipe to `wrangler secret put ANTHROPIC_API_KEY --env friend` → line
blanked; the drop-box name is in no push allowlist, so it can never ship by
accident). Rotation = same drop-box, same pipe. ⚠️ Not verified: whether her
key sits in a capped workspace — the $10-cap workspace remains the design
recommendation (§4); confirm with the owner before assuming a cap exists.
Her sweep runs donor-then-AI on every `:07` tick and scanPhoto is live — no
deploy was needed at any step.

Owner/conductor steps (values unreadable from the main Worker, so they cannot
be copied by an agent):

1. `ESTATE_APP_TOKEN_LIBRARY2` on her env — design §6.7 says **mint a NEW
   token** for her (she is her own estate consumer, paired with the estate's
   4th visibility column, which is the auth-worker build); the auth Worker
   must hold the matching value under the **same name**, and has since
   2026-08-16. Until both sides exist, her estate check is off and sign-ins sit
   `pending` for manual approval on her People page. ⚠️ **The name is `_LIBRARY2`
   as of 2026-08-17** — it was `_LIBRARY` while the gate hard-coded the app id.
   Full story, and how to verify the pairing, in the estate-identity section
   above.
2. `GOOGLE_BOOKS_API_KEY` — optional, reuse the main key (design §6.7).
3. **Firebase console**: add `padhard.heygabi.ai` (and the workers.dev host
   if she'll ever see it) to Authentication → Settings → Authorised domains
   on the `audiobook-catalog` project — BEFORE she gets the URL, or sign-in
   fails `auth/unauthorized-domain`. (Done for `padhard` 2026-08-16, when the
   hostname settled.)

## Gotchas that already bit

- ~~Wrangler nags on every `--env friend` command that `INDEX_URL` "exists at
  top level but not on env.friend.vars — probably not what you want". It IS
  what we want (phase-2 federation, inert by absence). Do not "fix" it.~~
  ✅ **Gone. Re-read against `apps/worker/wrangler.toml` on 2026-09-05:
  `INDEX_URL` is on `[env.friend.vars]` as well as top level** (added
  2026-08-25 for the index READ half, and federation phase 2 needs it too), so
  there is no asymmetry left to nag about. ⚠️ The *reason* the nag was
  ignorable has also expired — "inert by absence" was never how the push was
  held off; it is held off by `INDEX_PUSH_TOKEN` being unset, which is a
  secret and not a var. ~~If a similar nag appears for `DONOR_URL`, that one is
  still genuine and still correct to ignore (main has no `DONOR_URL`).~~
  ⚠️ **Corrected 2026-12-08:** main HAS had `DONOR_URL` since 2026-08-19
  (commit `68ef43c`; `wrangler.toml`'s friend block already said so on
  2026-09-18), so that nag has no asymmetry to point at either. Not re-checked
  by running wrangler.
- This LAN negative-caches new subdomains ~30 min (router NXDOMAIN cache) —
  a dead-looking `padhard.heygabi.ai` right after deploy is the router, not
  the deploy. Test via the workers.dev URL or another network.
- Her details-sweep cron is live (same `"7 * * * *"` string — it MUST match
  `DETAILS_SWEEP_CRON` or `scheduled()` ignores it). ⚠️ It no longer skips for
  want of an AI key — first because the donor build (2026-08-16) gave it a free
  source, and then because she got her own key the same night. It runs
  donor-then-AI and **spends her money** every tick that the donor cannot fully
  answer — see below.

## The donor-first details sweep (built 2026-08-16)

> **2026-12-08 — the donor is now a LIST, and all three libraries ask each
> other.** Owner order: *"books can fill details from each other in both
> directions from any of the shared libraries"* — asked whether that includes
> all three: *"All three"*. `DONOR_URL` is comma-separated and asked in order;
> each donor fills only what the earlier ones could not, and AI is asked only
> for what none filled. Her list is `https://library.heygabi.ai,https://bamie.heygabi.ai`
> (main first); main's is `padhard,bamie`. Parsing (https only, deduped, never
> the instance's own `SITE_ORIGIN`) is `apps/worker/src/lib/donor-origins.ts`;
> the order rules are `details-sweep.ts` §4b. **Built and tested, NOT deployed
> as of this note** — the three deploys are in `docs/TODO.md`. The paragraphs
> and table below describe the one-donor shape and were not otherwise rewritten.

Owner ask: *"before pinging the ai it checks other libraries for answers. If
I have Stormlight Archive don't have her look it up."*

**Her donor is the main library.** Every hourly tick, her sweep asks
`https://library.heygabi.ai/api/donor/details?title=…&author=…` for each
picked book's unasked missing details and copies what the main catalog
already holds, **before** any AI lookup.

⚠️ **Corrected 2026-08-17 (credentials catalog F-8).** This paragraph used to
say she ran in **donor-only mode** because she had no `ANTHROPIC_API_KEY`, and
that her tick's log line began `no ANTHROPIC_API_KEY — donor-only mode`. That
was true for a few hours on 2026-08-16 and has not been true since: she has her
**own** key (`wrangler secret list --env friend` confirms the name), so the
sweep is **donor-then-AI** — free answers from our catalog first, HER key and
HER money only for what the donor could not supply. Documents that say a
credential does not exist while it does are how a spend goes unnoticed; the
same claim was corrected in `wrangler.toml` and `scripts/push-secrets.mjs` the
same day.

| Piece | Where | Notes |
|---|---|---|
| Endpoint | `GET /api/donor/details` on BOTH instances | Header `X-Donor-Token` must equal the `DONOR_TOKEN` secret; unset/absent/wrong are all **404** (disabled, never advertised). Read-only; answers only filled detail fields + the matched work id/title |
| `DONOR_URL` | `[env.friend.vars]` = `https://library.heygabi.ai,https://bamie.heygabi.ai` (since 2026-12-08; was main alone) | A comma-separated list, asked in order. ⚠️ Corrected 2026-12-08: this row said main had NO `DONOR_URL`; main has carried `https://padhard.heygabi.ai` since 2026-08-19, and `padhard,bamie` since 2026-12-08 |
| `DONOR_TOKEN` | Secret on BOTH instances (set 2026-08-16, conductor; values nowhere) | Same value both sides. Rotate with `npm run secret -- DONOR_TOKEN` and `npm run secret:friend -- DONOR_TOKEN` — together, or her asks 404 |
| Provenance | `research_finding.source_tier = 'donor'` (migration 0320), `research_run.model = 'donor'`, `decided_how = 'auto'` | Donor copies are auditable/revertible on the queue page's auto-applied list like any machine batch |
| Convergence | Donor-ANSWERED fields count as asked; a reachable donor with no answer advances the rotation without silencing anything | Books the donor can't answer are re-asked on later rotations — the main library's own AI sweep is still filling its gaps hourly, so her donor keeps learning |
| Wrangler nag | ~~`DONOR_URL` "exists on env.friend but not at top level" on main-instance commands~~ | Obsolete since 2026-08-19 — the top level sets `DONOR_URL` too (corrected 2026-12-08) |

**Verifying her sweep worked:** a `research_run` row on `library-catalog-2nd`
with `model = 'donor'` and `triggered_by` NULL (query via the D1 command in
the table above). Her next `:07` cron tick after deploy is the true test.
