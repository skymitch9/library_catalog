# Third Library Instance (Jamie, `[env.bamie]`) — Access Reference

> **Audience:** Claude sessions and the owner. **Status:** TRACKED — no secret
> values and no email addresses here (this repo is PUBLIC).
> **Last verified: 2026-12-08** (~18:30–18:45 Phoenix), by the session that
> provisioned it. What was MEASURED is marked ✅; what was not is listed at the
> end. The precedent this follows is [`second-instance.md`](second-instance.md)
> (padhard); the runbook is [`provision-catalog.md`](provision-catalog.md).

## What it is

Jamie's physical-book catalog, provisioned from `catalog_request` **#5** (estate
D1 `estate_auth`) on the owner's order of 2026-12-08 ~17:40 Phoenix: *"i accepted
the request for Jamie's board game and physical book library, go ahead and
provision those. I added the claude keys"*. The first real run of
`scripts/provision-catalog.mjs` against a real request.

| Thing | Value |
|---|---|
| Site | <https://bamie.heygabi.ai> (custom domain) · `https://library-catalog-bamie.bgc-worker.workers.dev` |
| wrangler env / Worker | `bamie` / `library-catalog-bamie` |
| D1 | `library-catalog-3rd` (`7eb7b0d3-bf27-4a24-a26b-d366f8a8086d`), binding `DB`, shared `migrations_dir` |
| R2 | `library-3rd-covers`, binding `COVERS`; `COVERS_BASE_URL` = the managed `r2.dev` URL (launch tier, enabled with `wrangler r2 bucket dev-url enable`) |
| Estate app id | `library3` — token NAME `ESTATE_APP_TOKEN_LIBRARY3`, column `vis_library3` (auth migration `0024`, DEFAULT 0) |
| Registry row | `estate_catalog` id `library3`, label "Bamie", owner "Jamie" (full display name in D1) |
| Display name | "Bamie" — what Jamie typed in the request; the owner accepted it unedited |

## Who is owner — and why no address is in `wrangler.toml`

- ✅ **Jamie is `owner` through an `app_user` ROW** (id 1), written by the
  provisioner's `--seed-owner` step 6b right after the migration and BEFORE the
  first deploy, so nobody could sign in first and take the empty-table owner.
  Read back as `owner` before the deploy, and again after.
- `OWNER_EMAILS = ""` on `[env.bamie.vars]`, **on purpose**: owner order
  2026-12-08 — Jamie is owner in the database, and nobody's address goes in this
  public file. ⚠️ This differs from padhard, where `OWNER_EMAILS` is the estate
  owner's break-glass. There is **no break-glass** on this instance: recovery is
  a `wrangler d1 execute` on `library-catalog-3rd`.
- The estate owner's own account appeared as `member` (id 2) on 2026-12-08 when
  his browser opened the site — the estate auto-grant, which only happens when
  `/seen` answers *approved*, so it is also evidence the paired token works.

## Secrets (NAMES only)

| Name | Source | State |
|---|---|---|
| `ESTATE_APP_TOKEN_LIBRARY3` | minted by the provisioner, set on BOTH this env and `estate-auth` | ✅ set (step 9) |
| `ANTHROPIC_API_KEY` | ~~the owner's sealed Accept-time key (`owner/5.json`, deleted after inject)~~ → **replaced 2026-12-08 20:24 Phoenix by a NEW key the owner generated and set himself** (same key on `[env.bamie-games]`) | ✅ name listed, new Worker version 03:24:48Z; the old key is his to revoke |
| `GOOGLE_BOOKS_API_KEY`, `HARDCOVER_API_TOKEN`, `DONOR_TOKEN`, `PEER_TOKEN` | shared, from `.dev.vars` | ✅ pushed |
| `INDEX_PUSH_TOKEN` | its OWN value, paired with the index's `INDEX_PUSH_TOKEN_LIBRARY3` (owner 2026-12-08: *"Yes, now"*) | ✅ set; right token → index 422 on an empty snapshot, wrong → 401. Pushes on her first edit (index migration 0007 added the source) |
| `EBOOK_INGEST_TOKEN`, `AUDIOBOOK_MAPPING_TOKEN`, `INDEX_READ_TOKEN` | — | deliberately UNSET (route-enabling / per-instance) |

## Posture as shipped

`GABI_PANEL = "off"`, `BILLING_POLICY = "off"`, `PEERS` = the main library (**peered 2026-12-08**, owner: "Yes, peer them"; reciprocal; padhard not peered),
`AUDIOBOOK_SWEEP_MODE = "shadow"` and `AUDIOBOOK_SERIES_MODE = "shadow"` (a new
instance starts at shadow; main + padhard are `enforce` since 2026-12-01),
`ESTATE_CHECK = "enforce"`, `DEFAULT_THEME = "apple"`, crons `7 * * * *` and
`23 */4 * * *`. The hourly details sweep spends the key above.

**Donors (2026-12-08, later that evening).** Owner order: *"books can fill
details from each other in both directions from any of the shared
libraries"* — asked whether that includes all three: *"All three"*. Bamie's
`DONOR_URL` is now `https://library.heygabi.ai,https://padhard.heygabi.ai`
(it was main alone), and main and padhard each list bamie in theirs. The list
is asked in order before the key above is spent; each donor fills only what
the earlier one could not, and AI is asked only for what neither filled
(`apps/worker/src/lib/details-sweep.ts` §4b). This is the details donor
endpoint only, behind the shared `DONOR_TOKEN`; it is NOT peering, and
`PEERS` is unchanged. **Built and tested, NOT deployed as of this note** — the
three deploys (main, `deploy:friend`, `deploy:bamie`; no migration) are in
`docs/TODO.md`.

## Deploy

```
DEPLOY_HOLDER=<you> npm run deploy:bamie
```

Deploys so far (`docs/deploys.log`, `env=bamie`): `331e9584` (first), `56020a2a`
(`library3` recognised by the gate — see below).

## Gotchas the first real run found (all fixed, all in git)

1. `wrangler d1 create` now prints the id as JSONC — the parser missed it (`84053d1`).
2. Step 6 runs `db:migrate:<i>` from the ROOT; no root twin existed (`72757f2`).
3. 🔴 **`ESTATE_APPS` in `packages/estate-auth/src/gate.ts` did not know
   `library3`**, so the first deploy answered `/api/health` → `estate.app null`:
   the gate was OFF (safe direction — local auth only). Neither runbook names
   this list. Fixed in `23cb96e`, with a test that reads EVERY `ESTATE_APP` in
   `wrangler.toml`. A `library4` needs the same edit.
4. A `--resume` after step 10 would have replaced the sealed key with the
   owner's local one (seen on the games twin) — fixed `79d6772`.
5. `postdeploy:bamie` wrote the deploys.log line twice on the provisioner's
   own deploy; the duplicate was dropped. Not traced.

## ⚠️ NOT verified

- Jamie herself has not signed in (needs her browser).
- No book has been added, no cover uploaded to the `r2.dev` bucket.
- Main and padhard were NOT redeployed with the `library3`-aware code — the
  permission classifier refused it to the provisioning session; inert for them.
- Index federation, `READ_ORIGINS`, the `/status` CSP probe and `PEERS` are
  deliberately not done — each is the owner's own decision.
