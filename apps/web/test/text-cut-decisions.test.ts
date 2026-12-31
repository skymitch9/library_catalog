/**
 * The owner's text cut, 2026-12-31: "Gut all of it unless it's 100% needed for
 * a weird situation". A handful of sentences survived because he approved them
 * one by one; those are pinned here so a later tidy-up cannot remove them by
 * accident, along with one line per page proving the short version shipped.
 *
 * ⚠️ Read from the SOURCE: the components import `../api.js`, which loads
 * Firebase at module scope and cannot be imported under `tsx`, and this app has
 * no DOM harness. What this proves is that the words are in the shipped code —
 * not that they are legible.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ACCESS_UNAVAILABLE, BILLING_DENIED, SERVER_PROBLEM } from '../src/lib/error-wording.ts';

/** A source file with its comments removed, so a comment can neither pass nor fail a test. */
function code(path: string): string {
  return readFileSync(fileURLToPath(new URL(`../../../${path}`, import.meta.url)), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

/** `assert.match` without printing the whole file when it fails. */
function has(path: string, pattern: RegExp): void {
  assert.ok(pattern.test(code(path)), `${path} does not contain ${pattern}`);
}

describe('the sentences the owner kept', () => {
  it('13 — an empty GABI chat says she can change books and spend money', () => {
    has('apps/web/src/components/GabiPanel.tsx', /GABI can change books and spend money\./);
  });

  it('14 — a paid cover search that failed says it may still have cost money', () => {
    has('apps/worker/src/routes/covers.ts', /Search failed\. It may still have cost \$\{COVER_CENTS_EACH\}¢\./);
    has('packages/research/src/covers.ts', /COVER_CENTS_EACH = 6;/);
  });
});

describe('add books — the price is on the button and the way out is a button', () => {
  it('15 — a spine or barcode that only gave a series name says to check the volume', () => {
    has('apps/worker/src/routes/scan-jobs.ts', /Only the series name was read\. Check the volume\./);
  });

  it('every control that sends a photo carries the price', () => {
    has('apps/web/src/components/AddBookPanel.tsx', /Pick a photo · \{PHOTO_PRICE\}/);
    has('apps/web/src/components/AddBookPanel.tsx', /Read this shelf'\} · \$\{PHOTO_PRICE\}/);
  });

  it('a half-saved typed book offers the book, not a dead "Done"', () => {
    has('apps/web/src/components/AddWork.tsx', /navigate\(workPath\(partial\.workId\)\)\}>\s*Open the book/);
  });
});

describe('the shell, the book list and the book page ship the short lines', () => {
  it('waiting for approval says who must act', () => {
    has('apps/web/src/App.tsx', /An owner must approve you\./);
  });
  it('the book list filter says what it finds in its own label', () => {
    has('apps/web/src/pages/CollectionPage.tsx', /Same book entered twice/);
  });
  it('the book page and its edit box carry the short names', () => {
    has('apps/web/src/lib/shelf-view.ts', /'Not owned'/);
    has('apps/web/src/components/EditBox.tsx', /Search the web · /);
  });
});

describe('series and to-read pages', () => {
  it('"Find missing books" states the price the server states', () => {
    has('apps/web/src/pages/SeriesDetailPage.tsx', /SCAN_PRICE = '8¢'/);
    has('apps/web/src/pages/SeriesDetailPage.tsx', /`Find missing books · \$\{SCAN_PRICE\}`/);
    has('apps/worker/src/routes/series.ts', /BILLING_FEATURES\.series, 'Series volume scan', '8'/);
  });

  it('the series list, the universe page, the wishlist and My TBR ship the short lines', () => {
    has('apps/web/src/pages/SeriesPage.tsx', /label="holes in your run"/);
    has('apps/web/src/pages/UniversePage.tsx', /Nothing here yet\./);
    has('apps/web/src/components/Arrivals.tsx', /Try the rest again\./);
    has('apps/web/src/pages/TbrPage.tsx', /\{groups\.length\} to read</);
  });
});

describe('the Missing page', () => {
  const PAGE = 'apps/web/src/pages/DetailsQueuePage.tsx';

  it('decision 16: the spending figure is labelled as an estimate', () => {
    has(PAGE, /formatCents\(data\.spent\.estimatedCents\)\} label="Estimate\. Web-search fees are extra\."/);
  });

  it('decision 17: the button says it fills answers in, and what that costs', () => {
    has(PAGE, /`Look up and fill in \$\{outstanding\.length\} · \$\{formatCents\(outstanding\.length \* data\.centsEach\.low\)\}-\$\{formatCents\(outstanding\.length \* data\.centsEach\.high\)\}`/);
    // One book at a time costs too, and says so with the same server figures.
    has(PAGE, /rowPrice=\{`\$\{data\.centsEach\.low\}-\$\{data\.centsEach\.high\}¢`\}/);
  });

  it('answers that cannot be taken back say so where they are chosen', () => {
    has(PAGE, /None exists\. Don’t ask again\./);
    has(PAGE, /Nobody knows\. Don’t ask again\./);
  });
});

describe('export, people and the bulk bar', () => {
  it('the spreadsheet heading says it is not a backup', () => {
    has('apps/web/src/pages/ExportPage.tsx', /<h3>Spreadsheet \(not a backup\)<\/h3>/);
  });
  it('People ships the short lines', () => {
    has('apps/web/src/pages/PeoplePage.tsx', /\{pending\.length\} waiting for approval/);
  });
  it('the bulk bar ships the short progress lines', () => {
    has('apps/web/src/components/BulkActionBar.tsx', /`Marking \$\{done \+ 1\} of/);
  });
});

describe('a paid action that is switched off says so', () => {
  it('names the switch and who can turn it on, and blames neither role nor outage', () => {
    assert.equal(BILLING_DENIED, 'Switched off here. Ask the owner to turn it on.');
    assert.notEqual(BILLING_DENIED, SERVER_PROBLEM);
    assert.notEqual(BILLING_DENIED, ACCESS_UNAVAILABLE);
    const src = code('apps/web/src/lib/errors.ts');
    const named = src.search(/billing_denied'\) \{\s*return BILLING_DENIED;/);
    // Before the generic 403 wording, or the wrong cause wins again.
    assert.ok(named > 0 && named < src.indexOf("You don't have access to that."));
  });
});
