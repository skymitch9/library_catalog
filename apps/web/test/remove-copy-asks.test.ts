/**
 * Removing a copy or a cover on a book's page asks first.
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

describe('removing a copy or a cover asks first', () => {
  it('remove() is only ever called from a ConfirmButton', () => {
    const source = read('components/Copies.tsx');
    const calls = [...source.matchAll(/(on\w+)=\{\(\) => void remove\(/g)].map((m) => m[1]);
    assert.deepEqual(calls, ['onConfirm']);
  });

  // Same day, found while checking the copy button live: both cover buttons
  // (the book's own and one printing's) also deleted on one tap.
  for (const [file, call] of [
    ['components/CoverPanel.tsx', 'removeCover'],
    ['components/Editions.tsx', 'removeEditionCover'],
  ] as const) {
    it(`${call}() is only ever called from a ConfirmButton`, () => {
      const source = read(file);
      const uses = source.split(`api.${call}(`).length - 1;
      const asked = [
        ...source.matchAll(
          new RegExp(`onConfirm=\\{\\(\\) =>\\s*void run\\(\\(\\) => api\\.${call}\\(`, 'g'),
        ),
      ].length;
      assert.equal(uses, 1);
      assert.equal(asked, uses);
    });
  }

  it('the first press only arms it, and there is a way back', () => {
    const source = read('components/ConfirmButton.tsx');
    assert.match(source, /onClick=\{\(\) => setArmed\(true\)\}/);
    assert.match(source, /onClick=\{onConfirm\}/);
    assert.match(source, /Cancel/);
  });
});
