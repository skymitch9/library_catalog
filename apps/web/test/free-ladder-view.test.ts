/**
 * The "answered by" line on the Missing page. The sentences that listed every
 * free source left the page on 2026-12-31 (owner order); the record they were
 * made from is still written and is covered in the Worker's own tests.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sourceLabel } from '../src/lib/free-ladder-view.js';

describe('sourceLabel', () => {
  it('words every rung the ladder can name', () => {
    assert.equal(sourceLabel('audiobook'), 'the audiobook catalogue');
    assert.equal(sourceLabel('index'), 'the estate index');
    assert.equal(sourceLabel('openlibrary'), 'Open Library');
    assert.equal(sourceLabel('googlebooks'), 'Google Books');
    assert.equal(sourceLabel('hardcover'), 'Hardcover');
    assert.equal(sourceLabel('wikidata'), 'Wikidata');
    assert.equal(sourceLabel('llm'), 'a paid lookup');
  });

  it('⚠️ falls through to the bare key — visibly unfinished beats silently absent', () => {
    assert.equal(sourceLabel('newrung'), 'newrung');
  });
});
