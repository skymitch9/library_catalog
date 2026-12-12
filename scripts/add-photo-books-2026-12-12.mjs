/**
 * Five physical copies from the owner's photos, 2026-12-12 (owner: *"upload
 * these 4 books from pictures to my physical library, !sky's library"* →
 * *"Sorry 5 books, dungeon madness is a hard copy and a paperback"*).
 *
 * ## What is MEASURED and what is not
 *
 * | Book | Source of each fact |
 * |---|---|
 * | Peas on Earth | ISBN 9781645175056, writer, illustrator, imprint, ©2020 read off the back cover photo; 12 pages from Open Library (read 2026-12-12) |
 * | Project Hail Mary | ISBN 9798217374274 read off the barcode; it is ALREADY work 233 / edition 326 / copy 113, a PREORDER ("Estimated arrival 2026-12-05") — this is that copy arriving, so the copy flips to owned; nothing new is created |
 * | Dungeon Madness, hardcover | ISBN 9781637660508 read off the barcode; Mountaindale Press on the back; 422 pp + 2022 from Open Library |
 * | Dungeon Madness, paperback | ⚠️ NO barcode on the photographed back cover. 9781950914067 is Open Library's Mountaindale Press paperback (2019, 422 pp) — the only Mountaindale paperback, and the photo carries the Mountaindale logo. The CreateSpace 2017 paperback (9781542855167) is the other paperback and is ruled out by the logo. Recorded, with a note saying it was looked up, not read |
 * | Peppa Pig: First Look and Find | ISBN 9781503747661 read off the barcode; PI Kids / Phoenix International Publications and "Original publication 2019" off the back. Not in Open Library. No person credited, so `authors` is the publisher's own credit, "PI Kids" (precedent: work 128 "Editors of Silver Dolphin Books") |
 *
 * Board books are stored as format `hardcover` with edition_name "Board book"
 * (the format CHECK has no board-book value; the existing Silver Dolphin board
 * books are `hardcover`).
 *
 * MAIN instance only — the owner's shelf. `--friend` is refused.
 *
 *   npx tsx scripts/add-photo-books-2026-12-12.mjs --remote            # dry run
 *   npx tsx scripts/add-photo-books-2026-12-12.mjs --remote --commit
 */

import { execute, lit, parseFlags, query } from './lib/d1.mjs';
import { primaryAuthor, sortTitleFor, workKeyFor } from '../packages/core/src/titles.ts';

const flags = parseFlags();
if (flags.friend) {
  console.error("refused: these are the OWNER's copies — main instance only, never --friend.");
  process.exit(2);
}
const target = { remote: flags.remote, friend: false };
const q = (sql) => query(sql, target);

const RECEIVED = '2026-12-12';
const COPY_NOTE = 'Added from the owner\'s photos (front + back cover), 2026-12-12.';
const OL = (isbn) => `https://openlibrary.org/isbn/${isbn}`;

/** New works, each with its editions (one owned copy per edition). */
const WORKS = [
  {
    title: 'Peas on Earth',
    authors: 'Jonny Marx',
    illustrator: 'Lindsey Sagar',
    series: null,
    vol: null,
    editions: [
      {
        isbn13: '9781645175056',
        format: 'hardcover',
        edition_name: 'Board book',
        publisher: 'Silver Dolphin Books',
        year: 2020,
        pages: 12,
        source_url: OL('9781645175056'),
        note: 'Board book with cutouts. ISBN read off the barcode (photo, 2026-12-12). Third printing, April 2023.',
      },
    ],
  },
  {
    title: 'Dungeon Madness',
    authors: 'Dakota Krout',
    illustrator: null,
    series: 'The Divine Dungeon',
    vol: 2,
    editions: [
      {
        isbn13: '9781637660508',
        format: 'hardcover',
        edition_name: null,
        publisher: 'Mountaindale Press',
        year: 2022,
        pages: 422,
        source_url: OL('9781637660508'),
        note: 'ISBN read off the barcode (photo, 2026-12-12).',
      },
      {
        isbn13: '9781950914067',
        format: 'paperback',
        edition_name: null,
        publisher: 'Mountaindale Press',
        year: 2019,
        pages: 422,
        source_url: OL('9781950914067'),
        note:
          'ISBN LOOKED UP, not read: the photographed back cover shows no barcode. 9781950914067 is ' +
          "Open Library's Mountaindale Press paperback (2019); the photo carries the Mountaindale logo, " +
          'which rules out the 2017 CreateSpace paperback (9781542855167). Confirm against the barcode ' +
          'inside or on the book if it has one.',
      },
    ],
  },
  {
    title: 'Peppa Pig: First Look and Find',
    authors: 'PI Kids',
    illustrator: null,
    series: null,
    vol: null,
    editions: [
      {
        isbn13: '9781503747661',
        format: 'hardcover',
        edition_name: 'Board book',
        publisher: 'Phoenix International Publications',
        year: 2019,
        pages: null,
        source_url: null,
        note:
          'Board book, PI Kids imprint. ISBN read off the barcode (photo, 2026-12-12). "Original publication ' +
          '2019"; this printing 08/01/2026. Not in Open Library at entry.',
      },
    ],
  },
];

/** The Project Hail Mary preorder that arrived. */
const PREORDER = { copyId: 113, workId: 233, editionId: 326, isbn13: '9798217374274' };

const plan = WORKS.map((w) => ({ ...w, key: workKeyFor(w.title, w.authors), primary: primaryAuthor(w.authors) }));
const allIsbns = plan.flatMap((p) => p.editions.map((e) => e.isbn13));

const heldWorks = new Map(
  q(`SELECT id, work_key FROM work WHERE work_key IN (${plan.map((p) => lit(p.key)).join(',')})`).map((r) => [
    r.work_key,
    r.id,
  ]),
);
const heldIsbns = new Set(
  q(`SELECT isbn13 FROM edition WHERE isbn13 IN (${allIsbns.map(lit).join(',')})`).map((r) => r.isbn13),
);
const pre = q(
  `SELECT c.id, c.status, c.work_id, c.edition_id, e.isbn13 FROM copy c JOIN edition e ON e.id = c.edition_id WHERE c.id = ${PREORDER.copyId}`,
)[0];

const where = flags.remote ? 'production (MAIN)' : 'local';
console.log(`\n${where}: 5 physical copies from photos\n`);
for (const p of plan) {
  const at = heldWorks.has(p.key) ? `EXISTS work ${heldWorks.get(p.key)} — skip whole` : 'NEW work';
  console.log(`  ${p.title}  — ${p.authors}${p.series ? `  (${p.series} #${p.vol})` : ''}  ${at}`);
  for (const e of p.editions) {
    console.log(
      `    ${e.format}${e.edition_name ? ` (${e.edition_name})` : ''}  ${e.isbn13}  ${e.publisher}  ${e.year}  ${e.pages ?? '?'}pp` +
        (heldIsbns.has(e.isbn13) ? '  ⚠️ ISBN ALREADY HELD' : '  + owned copy'),
    );
  }
}
const preOk =
  pre && pre.work_id === PREORDER.workId && pre.edition_id === PREORDER.editionId && pre.isbn13 === PREORDER.isbn13;
console.log(
  `  Project Hail Mary — copy ${PREORDER.copyId}: ${pre ? pre.status : 'MISSING'} -> owned` +
    (preOk ? '' : '  ⚠️ does not match the expected preorder row — will NOT touch'),
);

const fresh = plan.filter((p) => !heldWorks.has(p.key) && p.editions.every((e) => !heldIsbns.has(e.isbn13)));
const flipPreorder = preOk && pre.status === 'preordered';
if (!flags.commit) {
  console.log(`\nDRY RUN. Nothing written. ${fresh.length} new work(s); preorder flip: ${flipPreorder}. Re-run with --commit.\n`);
  process.exit(0);
}

if (fresh.length) {
  execute(
    fresh.map(
      (p) =>
        `INSERT INTO work (title, authors, primary_author, work_key, sort_title, illustrator, series, series_index_sort, series_index_display)
         VALUES (${lit(p.title)}, ${lit(p.authors)}, ${lit(p.primary)}, ${lit(p.key)}, ${lit(sortTitleFor(p.title))},
                 ${lit(p.illustrator)}, ${lit(p.series)}, ${p.vol ?? 'NULL'}, ${lit(p.vol == null ? null : String(p.vol))});`,
    ),
    target,
  );
  const ids = new Map(
    q(`SELECT id, work_key FROM work WHERE work_key IN (${fresh.map((p) => lit(p.key)).join(',')})`).map((r) => [
      r.work_key,
      r.id,
    ]),
  );
  for (const p of fresh) p.workId = ids.get(p.key);
  if (fresh.some((p) => !p.workId)) {
    console.error('⚠️ a work did not read back after INSERT; stopping before editions.');
    process.exit(1);
  }
  const eds = fresh.flatMap((p) => p.editions.map((e) => ({ ...e, workId: p.workId })));
  execute(
    eds.map(
      (e) =>
        `INSERT INTO edition (work_id, isbn13, format, edition_name, publisher, published_year, pages, language, source, source_url, note)
         VALUES (${e.workId}, ${lit(e.isbn13)}, ${lit(e.format)}, ${lit(e.edition_name)}, ${lit(e.publisher)}, ${e.year},
                 ${e.pages ?? 'NULL'}, 'en', 'manual', ${lit(e.source_url)}, ${lit(e.note)});`,
    ),
    target,
  );
  const edIds = new Map(
    q(`SELECT id, isbn13 FROM edition WHERE isbn13 IN (${eds.map((e) => lit(e.isbn13)).join(',')})`).map((r) => [
      r.isbn13,
      r.id,
    ]),
  );
  if (eds.some((e) => !edIds.get(e.isbn13))) {
    console.error('⚠️ an edition did not read back after INSERT; stopping before copies.');
    process.exit(1);
  }
  execute(
    eds.map(
      (e) =>
        `INSERT INTO copy (work_id, edition_id, status, acquired_on, notes)
         VALUES (${e.workId}, ${edIds.get(e.isbn13)}, 'owned', ${lit(RECEIVED)}, ${lit(COPY_NOTE)});`,
    ),
    target,
  );
}
if (flipPreorder) {
  execute(
    [
      `UPDATE copy SET status = 'owned', acquired_on = ${lit(RECEIVED)},
              notes = ${lit('Preordered; arrived (estimated 2026-12-05) — confirmed by the owner\'s photo 2026-12-12.')},
              updated_at = datetime('now')
        WHERE id = ${PREORDER.copyId} AND status = 'preordered';`,
    ],
    target,
  );
}

// Read back.
const back = q(
  `SELECT w.id, w.title, w.series, w.series_index_display, e.format, e.edition_name, e.isbn13, c.id copy_id, c.status
     FROM work w JOIN edition e ON e.work_id = w.id LEFT JOIN copy c ON c.edition_id = e.id
    WHERE e.isbn13 IN (${[...allIsbns, PREORDER.isbn13].map(lit).join(',')}) ORDER BY w.id, e.id`,
);
console.log('\nREAD BACK:');
for (const r of back) {
  console.log(
    `  work ${r.id} ${r.title}${r.series ? ` (${r.series} #${r.series_index_display})` : ''} · ${r.format}${r.edition_name ? `/${r.edition_name}` : ''} ${r.isbn13} · copy ${r.copy_id} ${r.status}`,
  );
}
console.log('\nhttps://library.heygabi.ai/work/<id> for each.\n');
