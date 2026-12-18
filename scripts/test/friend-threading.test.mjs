/**
 * The instance (--friend, --bamie) must be threaded into every query/execute of
 * a backfill (2026-08 audit HIGH, `scripts/backfill-work-covers.mjs:35`; widened
 * to bamie and to every for-both-cleared script 2026-12-18).
 *
 * The bug: several writing backfills destructured only `{ commit, remote, limit }`
 * and passed a bare `{ remote }` to d1's query/execute, so `--friend --remote
 * --commit` silently read AND wrote the MAIN production catalogue while reporting
 * as if about padhard — `dbName({ remote, friend: undefined })` resolves to the
 * main DB. 2026-12-18 found 44 call sites still doing it.
 *
 * Two guards:
 *  1. `dbName` itself refuses a target that disagrees with the command line
 *     (unit tests below) — this catches scripts nobody converted.
 *  2. Structural: every script `for-both.mjs` may run on all three instances
 *     (`EVERY_INSTANCE_SCRIPTS`) must not pass a hand-made, instance-less target.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { dbName } from '../lib/d1.mjs';
import { EVERY_INSTANCE_SCRIPTS, INSTANCES } from '../lib/instances.mjs';

const repoFile = (rel) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');

/** A hand-made d1 target that carries `remote` and drops the instance. */
const INSTANCE_LESS = [
  /\{ remote \}/,
  /\{ remote: flags\.remote \}/,
  /\{ remote, friend \}/,
  /\{ remote: flags\.remote, friend: flags\.friend \}/,
];

describe('every for-both-cleared script threads the whole target', () => {
  const pkg = JSON.parse(repoFile('package.json'));
  for (const [npmName, file] of Object.entries(EVERY_INSTANCE_SCRIPTS)) {
    it(`${npmName} (${file})`, () => {
      assert.ok(pkg.scripts[npmName]?.includes(file), `package.json "${npmName}" must run ${file}`);
      // Comments may name the old bug; only code counts.
      const code = repoFile(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const bad of INSTANCE_LESS) {
        assert.doesNotMatch(code, bad, `${file} passes an instance-less target to d1 — a --bamie run would hit MAIN`);
      }
    });
  }
});

describe('the original 2026-08 audit fix stays fixed', () => {
  it('scripts/backfill-work-covers.mjs passes no instance-less target', () => {
    const code = repoFile('scripts/backfill-work-covers.mjs').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\{ remote \}/);
  });
});

describe('dbName — the command line and the target must agree', () => {
  it('resolves each instance when threaded', () => {
    assert.equal(dbName({ remote: true }, ['--remote']), INSTANCES.main.db);
    assert.equal(dbName({ remote: true, friend: true }, ['--friend']), 'library-catalog-2nd');
    assert.equal(dbName({ remote: true, bamie: true }, ['--bamie']), 'library-catalog-3rd');
  });

  it('refuses a target that dropped --bamie or --friend', () => {
    assert.throws(() => dbName({ remote: true }, ['--remote', '--bamie']), /says --bamie/);
    assert.throws(() => dbName({ remote: true, friend: true }, ['--bamie']), /says --bamie/);
    assert.throws(() => dbName({ remote: true }, ['--remote', '--friend']), /says --friend/);
  });

  it('refuses friend and bamie together', () => {
    assert.throws(() => dbName({ remote: true }, ['--friend', '--bamie']), /together/);
  });

  it('keeps friend and bamie remote-only', () => {
    assert.throws(() => dbName({ bamie: true }, ['--bamie']), /--bamie needs --remote/);
    assert.throws(() => dbName({ friend: true }, ['--friend']), /--friend needs --remote/);
  });

  it('takes an explicit instance at its word (a deliberate main read)', () => {
    assert.equal(dbName({ remote: false, instance: 'main' }, ['--bamie', '--remote']), 'library-catalog');
  });
});
