/**
 * Which source answered a question, in words, for the Missing page's
 * "answered by" line.
 *
 * The sentences that listed every free source and what each one said were
 * removed from the page (owner order 2026-12-31). ⚠️ The record itself is still
 * written on every run (`result_json.free`) and still sent as `run.free`: it is
 * how "why did this lookup cost money?" is answered.
 *
 * ⚠️ **Keep in step with `FreeRung` in `apps/worker/src/lib/free-details.ts`.**
 * An unrecognised key falls through to itself rather than vanishing, so a
 * missed one shows as the bare identifier: visibly unfinished, not silently
 * absent.
 */
export const SOURCE_LABEL: Record<string, string> = {
  audiobook: 'the audiobook catalogue',
  index: 'the estate index',
  openlibrary: 'Open Library',
  googlebooks: 'Google Books',
  hardcover: 'Hardcover',
  wikidata: 'Wikidata',
  llm: 'a paid lookup',
};

export function sourceLabel(rung: string): string {
  return SOURCE_LABEL[rung] ?? rung;
}
