/**
 * Removing a copy on a book's page asks first.
 *
 * Found 2026-12-31: "Remove" deleted on one tap. The wishlist's "Off the list"
 * is a separate control and was left as it is. A source check because this app
 * has no DOM renderer (see `bulk-action-bar-hooks.test.ts`).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), 'utf8');

describe('removing a copy asks first', () => {
  it('remove() is only ever called from a ConfirmButton', () => {
    const source = read('components/Copies.tsx');
    const calls = [...source.matchAll(/(on\w+)=\{\(\) => void remove\(/g)].map((m) => m[1]);
    assert.deepEqual(calls, ['onConfirm']);
  });

  it('the first press only arms it, and there is a way back', () => {
    const source = read('components/ConfirmButton.tsx');
    assert.match(source, /onClick=\{\(\) => setArmed\(true\)\}/);
    assert.match(source, /onClick=\{onConfirm\}/);
    assert.match(source, /Cancel/);
  });
});
