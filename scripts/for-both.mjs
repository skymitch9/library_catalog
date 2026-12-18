#!/usr/bin/env node
/**
 * Run one ops command against EVERY instance — main, then padhard (friend),
 * then bamie — stopping on the first failure.
 *
 * ⚠️ The file keeps its old name (`for-both`) because `deploy:both`,
 * `db:migrate:both` and the docs call it by that name. Since 2026-12-18 it
 * covers THREE instances (owner, pilot chat 2026-12-17: "Yes, all three").
 *
 * ## Backfills (no twin) run on all three — only if CLEARED, and PROVED
 *
 * `deploy` and `db:migrate` have real `:bamie` twins (they change wrangler's
 * `--env`). A no-twin script (a backfill) runs three times: as given, then
 * with `--friend`, then with `--bamie` (2026-12-18, owner via the pilot: "Fix
 * bamie backfills in Gabi session"). Three guards make that honest:
 *
 * 1. **Default-deny list.** Only scripts in `EVERY_INSTANCE_SCRIPTS`
 *    (`scripts/lib/instances.mjs`) run here; anything else is refused before
 *    MAIN runs, with the reason. Some backfills use the OWNER's data (his
 *    audiobooks, his ratings, his pledges) and must not land on another
 *    household's catalog; the list says which and why.
 * 2. **`--remote` is required up front.** friend and bamie are remote-only, so
 *    without it MAIN would run and the second half would fail — two instances
 *    out of step for nothing.
 * 3. **Reach proof.** Each run gets `LC_D1_REACH_LOG`; `d1.mjs` writes every
 *    database it touched there. A run that exits 0 but reached no database, or
 *    a different one, is a FAILURE here. Until 2026-12-18, 44 call sites passed
 *    a bare `{ remote }` to d1, so a "FRIEND" half could quietly re-run MAIN —
 *    and nothing could tell. The summary prints a number per instance from the
 *    same log.
 *
 * A script with a `:friend` twin but no `:bamie` twin is refused BEFORE
 * anything runs, so it can never leave two instances done and one not.
 *
 * Owner ask, 2026-08-25: *"we should do something so we dont need to always do
 * different things for these 2 libraries."*
 *
 *   node scripts/for-both.mjs deploy                    # deploy, :friend, :bamie
 *   node scripts/for-both.mjs db:migrate                # db:migrate, :friend, :bamie
 *   node scripts/for-both.mjs backfill:covers -- --remote --commit   # main, --friend, --bamie
 *
 * ## ⚠️ Why this is a RUNNER and not a `--both` flag in `scripts/lib/d1.mjs`
 *
 * That was the first design, and it does not fit. `parseFlags()` returns one
 * `{ commit, remote, friend, limit }` object and every backfill in `scripts/`
 * reads it ONCE and then runs its single pass — the sweep, the report and the
 * writes are all built around one target. Teaching `parseFlags` about `--both`
 * would make it return something no caller's control flow can use, so each of
 * the ~15 backfills would have to grow a loop of its own. Fifteen copies of the
 * same loop is exactly the near-duplicate this project bans.
 *
 * The loop belongs in ONE place, above the scripts, which is here. `--friend`
 * inside `d1.mjs` stays exactly as it is (remote-only, guarded), and this runner
 * simply supplies it twice.
 *
 * ## The two shapes it handles
 *
 * 1. **A `:friend` TWIN exists** (`deploy` ↔ `deploy:friend`) — run both npm
 *    scripts. This is the only correct form for `deploy` and `db:migrate`,
 *    whose friend variants change wrangler's `--env`, not a script flag.
 * 2. **No twin** (`backfill:covers`) — run the same script three times,
 *    appending `--friend` the second time and `--bamie` the third. Only for a
 *    script on the cleared list, only with `--remote`, and each run must prove
 *    it reached its own database (see above).
 *
 * ⚠️ It does NOT roll back. A failure on the second instance leaves the first
 * one applied, which is the honest state — the alternative is a runner that
 * un-deploys a good deploy. It says so plainly and exits non-zero.
 *
 * ## ⚠️ Why this commits `docs/deploys.log` between the halves
 *
 * Found the first time `deploy:both` was run, 2026-08-25: main deploys →
 * `postdeploy` runs `deploy-done.mjs`, whose whole job is to APPEND a line to
 * `docs/deploys.log` → the tree is now dirty → the friend half's
 * `predeploy:friend` runs `check-clean.mjs`, which refuses. The requirement is
 * circular — the deploy is what writes the file — so the runner settles it.
 *
 * ⚠️ **Path-limited, one file, and only when it is the ONLY dirty path.**
 * `git commit -- docs/deploys.log` commits that path alone and never touches
 * the index, so it is safe beside a human or another agent with work in
 * progress. Anything else dirty and the runner **STOPS** rather than
 * committing: the estate's rule for a job that commits is an explicit
 * allowlist, never `git add -A`, and this is that rule with a list of one.
 *
 * ⚠️ **`check-clean.mjs` is deliberately NOT relaxed.** Teaching a deploy guard
 * to ignore a path is a change to the thing that stops uncommitted CODE
 * reaching production, and it would apply to every deploy for ever. Committing
 * the log — which `deploy-done.mjs` already tells you to do — costs nothing and
 * leaves the guard exactly as strict as it was.
 */

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { EVERY_INSTANCE_SCRIPTS, INSTANCES } from './lib/instances.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const script = argv[0];
if (!script || script.startsWith('-')) {
  console.error('usage: node scripts/for-both.mjs <npm-script> [-- <args passed to both runs>]');
  console.error('e.g.   node scripts/for-both.mjs backfill:covers -- --remote --commit');
  process.exit(1);
}
// Everything after the first `--` is forwarded to BOTH runs unchanged.
const sepIdx = argv.indexOf('--');
const passthrough = sepIdx === -1 ? argv.slice(1) : argv.slice(sepIdx + 1);

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
if (!pkg.scripts?.[script]) {
  console.error(`for-both: package.json has no script "${script}".`);
  process.exit(1);
}
const twin = `${script}:friend`;
const hasTwin = Boolean(pkg.scripts?.[twin]);
const bamieTwin = `${script}:bamie`;
const hasBamieTwin = Boolean(pkg.scripts?.[bamieTwin]);
if (hasTwin && !hasBamieTwin) {
  console.error(
    `for-both: "${script}" has a :friend twin but no "${bamieTwin}" in package.json.\n` +
      'Nothing was run: every instance must be reachable before any of them is touched.\n' +
      `Add "${bamieTwin}" (mirroring "${twin}"), then re-run.`,
  );
  process.exit(1);
}

// A no-twin script: cleared list, --remote, and no instance flag of the caller's
// own — all checked BEFORE anything runs. See the header.
if (!hasTwin) {
  if (!Object.hasOwn(EVERY_INSTANCE_SCRIPTS, script)) {
    console.error(
      `for-both: "${script}" is not cleared to run on every instance. Nothing was run.\n` +
        'Cleared scripts are listed in scripts/lib/instances.mjs (EVERY_INSTANCE_SCRIPTS),\n' +
        'with the reasons some are deliberately left off (they use the owner\'s own data).\n' +
        `Run it per instance by hand if that is what you mean: npm run ${script} -- --remote [--friend|--bamie]`,
    );
    process.exit(1);
  }
  if (!passthrough.includes('--remote')) {
    console.error(
      `for-both: "${script}" needs --remote. friend and bamie have no local copy, so without it\n` +
        'only MAIN could run and the other two would fail after it. Nothing was run.\n' +
        `e.g. node scripts/for-both.mjs ${script} -- --remote`,
    );
    process.exit(1);
  }
  if (passthrough.includes('--friend') || passthrough.includes('--bamie')) {
    console.error('for-both: do not pass --friend or --bamie; this runner supplies them. Nothing was run.');
    process.exit(1);
  }
}

/**
 * What one run's `LC_D1_REACH_LOG` says it touched: `{ dbs, reads, rows, writes }`.
 * `reads` counts queries, `rows` the rows they returned, `writes` the statements
 * executed. See `recordReach` in `scripts/lib/d1.mjs`.
 */
function readReach(file) {
  const reach = { dbs: new Set(), reads: 0, rows: 0, writes: 0 };
  if (!existsSync(file)) return reach;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [db, kind, n] = line.split('\t');
    if (!db) continue;
    reach.dbs.add(db);
    if (kind === 'read') { reach.reads += 1; reach.rows += Number(n) || 0; }
    else if (kind === 'write') reach.writes += Number(n) || 0;
  }
  return reach;
}

/** One `npm run` child, inheriting stdio so the underlying output is the output. */
function runNpm(name, args, env = {}) {
  return new Promise((resolveExit) => {
    // `shell: true` because npm is a .cmd on Windows and Node 20+ refuses to
    // spawn one directly (EINVAL). Nothing here interpolates user input beyond
    // the argv this process was given, and the parts are quoted.
    const parts = ['run', name, ...(args.length ? ['--', ...args] : [])];
    const child = spawn('npm', parts.map((p) => `"${String(p).split('"').join('\\"')}"`), {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
      env: { ...process.env, ...env },
    });
    child.on('exit', (code) => resolveExit(code ?? 1));
  });
}

/** The one file this runner may ever commit. See the header. */
const DEPLOY_LOG = 'docs/deploys.log';

function git(args) {
  // No shell: nothing here goes near PowerShell quoting, which is why a commit
  // message can be passed with -m safely from this script and not from a
  // chained shell command.
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}

/** `XY path`, or `XY old -> new` for a rename. */
function pathOf(line) {
  const rest = line.slice(3).trim();
  const arrow = rest.indexOf(' -> ');
  return (arrow === -1 ? rest : rest.slice(arrow + 4)).replace(/^"|"$/g, '');
}

/**
 * Commit the deploy log the half that just finished wrote, so the NEXT half's
 * `check-clean` sees a clean tree. Returns false when it cannot, having said
 * why — the caller then stops rather than producing a confusing guard failure.
 */
function settleDeployLog(label) {
  let dirty;
  try {
    dirty = git(['status', '--porcelain']).split('\n').filter((l) => l.trim() !== '');
  } catch {
    console.log('for-both: no git available — leaving the tree alone.');
    return true;
  }
  if (dirty.length === 0) return true;

  const others = dirty.filter((l) => pathOf(l) !== DEPLOY_LOG);
  if (others.length > 0) {
    console.error(`\nfor-both: STOPPING after ${label}. The tree is dirty beyond ${DEPLOY_LOG}:\n`);
    for (const line of others.slice(0, 20)) console.error(`  ${line}`);
    console.error(
      [
        '',
        'The next instance would be refused by check-clean, and this runner will not',
        'commit anything but the deploy log. Commit or set aside the work above, then',
        'run the remaining half on its own (e.g. `npm run deploy:friend`).',
        '',
      ].join('\n'),
    );
    return false;
  }

  git(['commit', '-m', `deploys.log: ${script} — ${label} half (for-both)`, '--', DEPLOY_LOG]);
  console.log(`\nfor-both: committed ${DEPLOY_LOG} for the ${label} half.`);
  return true;
}

const runs = hasTwin
  ? [
      { label: 'MAIN', name: script, args: passthrough },
      { label: 'FRIEND', name: twin, args: passthrough },
      { label: 'BAMIE', name: bamieTwin, args: passthrough },
    ]
  : [
      { label: 'MAIN', name: script, args: passthrough, db: INSTANCES.main.db },
      { label: 'FRIEND', name: script, args: [...passthrough, '--friend'], db: INSTANCES.friend.db },
      { label: 'BAMIE', name: script, args: [...passthrough, '--bamie'], db: INSTANCES.bamie.db },
    ];

/** Stop, saying which instances already ran — the honest out-of-step state. */
function stop(i, why, code) {
  console.error(
    `\nfor-both: ${runs[i].label} ${why}. STOPPING.` +
      (i === 0
        ? ' Nothing ran against the other instances.'
        : ` ⚠️ ${runs.slice(0, i).map((r) => r.label).join(' + ')} already succeeded — the instances are now out of step until the rest is run.`),
  );
  // process.exit skips `finally`, so tidy the reach logs here too.
  if (reachDir) rmSync(reachDir, { recursive: true, force: true });
  process.exit(code);
}

const reachDir = hasTwin ? null : mkdtempSync(join(tmpdir(), 'lc-for-both-'));
const report = [];
try {
  for (const [i, run] of runs.entries()) {
    console.log(`\n=== for-both ${i + 1}/${runs.length}: ${run.label} — npm run ${run.name} ===\n`);
    const reachLog = reachDir ? join(reachDir, `${run.label}.log`) : null;
    const code = await runNpm(run.name, run.args, reachLog ? { LC_D1_REACH_LOG: reachLog } : {});
    if (code !== 0) stop(i, `exited ${code}`, code);

    if (reachLog) {
      // ⚠️ Exit 0 is not proof. Only the reach log says WHICH catalog it touched.
      const reach = readReach(reachLog);
      const dbs = [...reach.dbs];
      if (dbs.length === 0) {
        stop(i, 'exited 0 but never reached a database, so nothing proves which instance it ran on', 3);
      }
      if (dbs.length !== 1 || dbs[0] !== run.db) {
        stop(i, `was meant for ${run.db} but reached ${dbs.join(' + ')}`, 3);
      }
      report.push({ label: run.label, ...reach, db: dbs[0] });
    }
    // Between halves only, and only for a twin (deploy/migrate): that is what
    // writes deploys.log and meets check-clean next. A backfill does neither,
    // and stopping it after MAIN over unrelated dirty files would leave the
    // instances out of step for nothing. After the LAST half the caller owns the
    // tree, and a runner that tidied up behind itself would hide what changed.
    if (hasTwin && i < runs.length - 1 && !settleDeployLog(run.label)) process.exit(1);
  }
} finally {
  if (reachDir) rmSync(reachDir, { recursive: true, force: true });
}

console.log(`\nfor-both: ${script} completed on all ${runs.length} instances (${runs.map((r) => r.label).join(', ')}).`);
if (hasTwin) {
  console.log(`⚠️ commit ${DEPLOY_LOG} — the last half's line is still uncommitted.`);
} else {
  // A number per instance, measured by d1 itself rather than parsed from each
  // backfill's own wording. `write statements` counts statements sent, not rows
  // changed (see `execute` in d1.mjs); a dry run shows 0.
  for (const r of report) {
    console.log(
      `  ${r.label.padEnd(6)} ${r.db.padEnd(20)} ${r.reads} quer${r.reads === 1 ? 'y' : 'ies'}, ` +
        `${r.rows} row(s) read, ${r.writes} write statement(s)`,
    );
  }
}
