/**
 * The catalog's instances, and which backfills are cleared to run on every one.
 *
 * ONE table, read by `scripts/lib/d1.mjs` (which database a run talks to) and
 * `scripts/for-both.mjs` (which instances a run covers), so the two cannot
 * disagree about what an instance is called. The D1 names are the
 * `database_name`s in `apps/worker/wrangler.toml`: the top-level binding,
 * `[[env.friend.d1_databases]]` and `[[env.bamie.d1_databases]]`.
 *
 * Importing this file runs nothing, so tests can read it.
 */

export const INSTANCES = Object.freeze({
  main: Object.freeze({ key: 'main', label: 'MAIN', db: 'library-catalog', flag: null }),
  friend: Object.freeze({ key: 'friend', label: 'FRIEND', db: 'library-catalog-2nd', flag: '--friend' }),
  bamie: Object.freeze({ key: 'bamie', label: 'BAMIE', db: 'library-catalog-3rd', flag: '--bamie' }),
});

/** Every instance, in the order `for-both.mjs` runs them. */
export const INSTANCE_ORDER = Object.freeze(['main', 'friend', 'bamie']);

/** `main` | `friend` | `bamie` from a `{ friend, bamie }` target. Both at once is refused. */
export function instanceOf(target = {}) {
  if (target.friend && target.bamie) {
    throw new Error('--friend and --bamie together: a run talks to ONE instance. Pick one.');
  }
  if (target.bamie) return 'bamie';
  if (target.friend) return 'friend';
  return 'main';
}

/** The instance the command line names. Both flags at once is refused. */
export function instanceFromArgv(argv = process.argv.slice(2)) {
  return instanceOf({ friend: argv.includes('--friend'), bamie: argv.includes('--bamie') });
}

/**
 * The npm scripts `for-both.mjs` may run on EVERY instance (main, friend, bamie)
 * when the script has no `:friend`/`:bamie` twin. Default-deny: a script that is
 * not listed is refused by the runner before anything runs.
 *
 * ⚠️ To be listed, a script must (1) pass the whole target (`flags`, or
 * `{ remote, friend, bamie }`) to every d1 `query`/`execute` — the
 * `scripts/test/friend-threading.test.mjs` guard checks this for every entry —
 * and (2) mean the same thing on every instance. Deliberately NOT listed, with
 * the reason, so nobody adds them without deciding it:
 *
 * - `backfill:audiobooks`, `seed:audiobook-aliases` — match against the OWNER's
 *   audiobook catalog; on another household's instance that claims his audio.
 * - `backfill:read-states` — writes read state from the OWNER's ratings.
 * - `import:crowdfunding`, `seed:verdicts` — the owner's pledges and the owner's
 *   `series-overrides.json` answers.
 * - `import:ebooks`, `ebooks:export`, `ebooks:plan` — carry their own instance
 *   switches (API URL, database names) that know main and friend only.
 * - `check:cross-links` — refuses every instance but main by design.
 * - `backfill:reviews` — never touches D1, so a run could not prove which
 *   instance it reached.
 *
 * Added 2026-12-18 (owner via the pilot: "Fix bamie backfills in Gabi session").
 */
export const EVERY_INSTANCE_SCRIPTS = Object.freeze({
  'backfill:covers': 'scripts/backfill-covers.mjs',
  'backfill:series': 'scripts/backfill-series.mjs',
  'backfill:series-volumes': 'scripts/backfill-series-volumes.mjs',
  'backfill:years': 'scripts/backfill-years.mjs',
  'backfill:openlibrary-ids': 'scripts/backfill-openlibrary-ids.mjs',
  'backfill:missing-covers': 'scripts/backfill-missing-covers.mjs',
  'backfill:missing-isbns': 'scripts/backfill-missing-isbns.mjs',
  'backfill:edition-kinds': 'scripts/backfill-edition-kinds.mjs',
  'backfill:missing-editions': 'scripts/backfill-missing-editions.mjs',
  'backfill:universes': 'scripts/backfill-universes.mjs',
  'backfill:omnibus': 'scripts/backfill-omnibus-collects.mjs',
  'backfill:ebooks': 'scripts/backfill-ebook-holdings.mjs',
  'apply:findings': 'scripts/apply-pending-findings.mjs',
  'audit:series-aggregates': 'scripts/audit-series-aggregates.mjs',
  'check:cover-health': 'scripts/check-cover-health.mjs',
});
