/**
 * `DONOR_URL` as a list (owner order 2026-12-08: *"books can fill details from
 * each other in both directions from any of the shared libraries"* — *"All
 * three"*). The parser is the one place every reader decides what "a donor is
 * configured" means, so its refusals are pinned here one by one.
 */
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { donorOrigins, parseDonorUrls } from './donor-origins.js';

test('a single URL is a list of one, exactly the origin it names — backward compatible', () => {
  assert.deepEqual(parseDonorUrls('https://library.heygabi.ai'), {
    origins: ['https://library.heygabi.ai'],
    rejected: [],
  });
  assert.deepEqual(parseDonorUrls('https://padhard.heygabi.ai', 'https://library.heygabi.ai'), {
    origins: ['https://padhard.heygabi.ai'],
    rejected: [],
  });
});

test('the configured lists parse in the order written', () => {
  assert.deepEqual(
    donorOrigins('https://padhard.heygabi.ai,https://bamie.heygabi.ai', 'https://library.heygabi.ai'),
    ['https://padhard.heygabi.ai', 'https://bamie.heygabi.ai'],
  );
  assert.deepEqual(
    donorOrigins('https://library.heygabi.ai,https://padhard.heygabi.ai', 'https://bamie.heygabi.ai'),
    ['https://library.heygabi.ai', 'https://padhard.heygabi.ai'],
  );
});

test('a garbage list is cleaned: blanks, http://, duplicates and non-URLs are dropped, and named', () => {
  const parsed = parseDonorUrls(
    ' , https://padhard.heygabi.ai ,, http://bamie.heygabi.ai,https://padhard.heygabi.ai/, not a url ,https://PADHARD.heygabi.ai/work/7,https://bamie.heygabi.ai ',
  );
  assert.deepEqual(parsed.origins, ['https://padhard.heygabi.ai', 'https://bamie.heygabi.ai']);
  assert.deepEqual(parsed.rejected, [
    // ⚠️ https only: the ask carries the shared DONOR_TOKEN in a header.
    { entry: 'http://bamie.heygabi.ai', why: 'not https' },
    // A trailing slash, a path and a capitalised host are all the same origin.
    { entry: 'https://padhard.heygabi.ai/', why: 'duplicate' },
    { entry: 'not a url', why: 'not a URL' },
    { entry: 'https://PADHARD.heygabi.ai/work/7', why: 'duplicate' },
  ]);
});

test('blanks alone are no donor and no complaint', () => {
  assert.deepEqual(parseDonorUrls(' , ,'), { origins: [], rejected: [] });
  assert.deepEqual(parseDonorUrls(''), { origins: [], rejected: [] });
  assert.deepEqual(parseDonorUrls(undefined), { origins: [], rejected: [] });
});

test("an instance's own SITE_ORIGIN is never a donor — however it is spelled", () => {
  const parsed = parseDonorUrls(
    'https://library.heygabi.ai/,https://padhard.heygabi.ai',
    'https://library.heygabi.ai',
  );
  assert.deepEqual(parsed.origins, ['https://padhard.heygabi.ai']);
  assert.deepEqual(parsed.rejected, [
    { entry: 'https://library.heygabi.ai/', why: 'this instance itself' },
  ]);
  // A list that is ONLY itself is no donor at all.
  assert.deepEqual(donorOrigins('https://bamie.heygabi.ai', 'https://bamie.heygabi.ai/'), []);
});

test('a missing or unparseable SITE_ORIGIN excludes nothing, and never throws', () => {
  assert.deepEqual(donorOrigins('https://padhard.heygabi.ai', undefined), ['https://padhard.heygabi.ai']);
  assert.deepEqual(donorOrigins('https://padhard.heygabi.ai', 'garbage'), ['https://padhard.heygabi.ai']);
});
