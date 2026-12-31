/**
 * What the duplicates view SAYS.
 *
 * The empty state is two words (owner order 2026-12-31). What keeps "none"
 * honest is that a FAILED look says something else: `DuplicatesView` draws the
 * error in its own branch and never this constant.
 *
 * ⚠️ These are pure string functions in `src/lib/` on purpose: this app's tests
 * run under `node:test` with no DOM, so a sentence written inline in JSX is a
 * sentence nothing can pin. That is the same reason `details-outstanding.ts`
 * and `residue-sentence.ts` exist as libraries.
 */
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

import { UNKNOWN_AUTHOR } from '@lc/core';

import {
  duplicateAuthorLabel,
  duplicateRowDetail,
  NO_DUPLICATES,
  duplicatesSummary,
} from '../src/lib/duplicates-view.js';
import type { DuplicateGroupView, DuplicateWork } from '../src/api.js';

const work = (over: Partial<DuplicateWork> = {}): DuplicateWork => ({
  id: 1,
  title: 'Firefight',
  subtitle: null,
  authors: 'Brandon Sanderson',
  series: null,
  copyCount: 1,
  ...over,
});

const group = (...works: DuplicateWork[]): DuplicateGroupView => ({
  key: 'firefight|brandon sanderson',
  works,
});

describe('NO_DUPLICATES', () => {
  it('says there are none, and claims nothing about a failure', () => {
    assert.match(NO_DUPLICATES, /^No duplicates/);
    assert.doesNotMatch(NO_DUPLICATES, /fail|error|couldn/i);
  });
});

describe('duplicatesSummary', () => {
  it('counts records and groups apart — a group of three is one decision', () => {
    const groups = [
      group(work({ id: 1 }), work({ id: 2 }), work({ id: 3 })),
      group(work({ id: 4 }), work({ id: 5 })),
    ];
    assert.equal(duplicatesSummary(groups), '2 books entered more than once (5 records)');
  });

  it('singular reads as a sentence', () => {
    assert.equal(
      duplicatesSummary([group(work({ id: 1 }), work({ id: 2 }))]),
      '1 book entered more than once (2 records)',
    );
  });
});

describe('duplicateAuthorLabel', () => {
  it('⚠️ the sentinel becomes words here and nowhere else', () => {
    assert.equal(duplicateAuthorLabel(UNKNOWN_AUTHOR), 'Author unknown');
  });

  it('a real author is shown as recorded', () => {
    assert.equal(duplicateAuthorLabel('Brandon Sanderson'), 'Brandon Sanderson');
  });
});

describe('duplicateRowDetail', () => {
  it('shows the fields that tell two records in a group apart', () => {
    assert.equal(
      duplicateRowDetail(work({ subtitle: 'The Reckoners', series: 'Reckoners', copyCount: 2 })),
      'The Reckoners · Reckoners · 2 copies',
    );
  });

  it('a record with no copy says so rather than showing a bare zero', () => {
    assert.equal(duplicateRowDetail(work({ copyCount: 0 })), 'no copies');
  });

  it('never leaves a lonely separator', () => {
    const detail = duplicateRowDetail(work());
    assert.equal(detail, '1 copy');
    assert.ok(!detail.startsWith('·'));
    assert.ok(!detail.endsWith('·'));
  });
});
