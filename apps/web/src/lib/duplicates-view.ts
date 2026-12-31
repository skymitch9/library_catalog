/**
 * The words the duplicates view puts on screen.
 *
 * Pure, and in `lib/` rather than inline in `CollectionPage.tsx`, for the
 * reason every other file here is: this app's tests run under `node:test` with
 * no DOM, so a sentence that lives in JSX is a sentence nothing can pin. The
 * empty state is the one most worth pinning — it is what the owner sees on the
 * day the feature works perfectly.
 */

import { UNKNOWN_AUTHOR } from '@lc/core';
import type { DuplicateGroupView, DuplicateWork } from '../api.js';

/**
 * What a clean finder says.
 *
 * ⚠️ Shown ONLY on an answered request with zero groups. A failed one renders
 * its own error line in `CollectionPage`, so "none" never covers a failure.
 */
export const NO_DUPLICATES = 'No duplicates.';

/** "2 books entered more than once (5 records)" — the header above the list. */
export function duplicatesSummary(groups: readonly DuplicateGroupView[]): string {
  const works = groups.reduce((n, g) => n + g.works.length, 0);
  return `${groups.length.toLocaleString()} ${
    groups.length === 1 ? 'book' : 'books'
  } entered more than once (${works.toLocaleString()} records)`;
}

/**
 * The author, as a person reads it.
 *
 * ⚠️ The sentinel becomes words here and nowhere else. The API deliberately
 * hands over the raw stored string — `workKeyFor` needs it — so exactly one
 * place has to know that `?unknown` is not somebody's name.
 */
export function duplicateAuthorLabel(authors: string): string {
  return authors === UNKNOWN_AUTHOR ? 'Author unknown' : authors;
}

/**
 * The line under a title that tells two rows in a group apart.
 *
 * Only the parts that exist, joined with a middle dot. ⚠️ A row with nothing
 * to say gets an empty string rather than a lonely separator — the two rows in
 * a group often differ in exactly one of these fields, and that difference is
 * the whole reason the person is on this screen.
 */
export function duplicateRowDetail(work: DuplicateWork): string {
  const parts: string[] = [];
  if (work.subtitle) parts.push(work.subtitle);
  if (work.series) parts.push(work.series);
  if (work.copyCount > 0) {
    parts.push(`${work.copyCount} cop${work.copyCount === 1 ? 'y' : 'ies'}`);
  } else {
    // Worth saying out loud: a work with no copy at all is the likelier of a
    // pair to be the stray row, and "0 copies" reads as a missing number.
    parts.push('no copies');
  }
  return parts.join(' · ');
}
