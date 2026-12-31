import { useCallback, useEffect, useState } from 'react';
import { WORK_RELATIONS, type WorkRelation } from '@lc/core';
import { api, type RelatedWork, type WorkSummary } from '../api.js';
import { describeError } from '../lib/errors.js';
import { Cover } from '../components/Cover.js';

/**
 * Books that belong together without sharing a series.
 *
 * ## ⚠️ One relation, two sentences
 *
 * `contains` and `precedes` are directional, and a link stored once has to read
 * correctly from both ends. *The Divine Dungeon Complete Series* **contains**
 * *Dungeon Born*; opening *Dungeon Born* must say **part of**, not "contains".
 * That is what `outgoing` on the API response is for — the server says which end
 * of the stored row you are standing on, and this table turns that into words.
 *
 * The two symmetric relations read the same either way, which is why they are
 * symmetric and why `createWorkRelation` in `@lc/db` sorts *their* ids and not
 * the other two's.
 *
 * ## Everything here is typed by a person, on purpose
 *
 * No source knows the connections this catalog actually needs: nine Sanderson
 * novellas share the Cosmere and carry no series between them; *Invent Short
 * Story* is a sampler of Completionist Chronicles book 7; *Firstborn / Defending
 * Elysium* is a bind-up whose two halves belong in different places. Half this
 * library is absent from Open Library altogether (isbn-ladder.md §4.2), so a
 * feature that waited for an API would never have fired once.
 */

/** [what an outgoing link says, what the same link says from the other end]. */
const RELATION_LABEL: Record<WorkRelation, [string, string]> = {
  same_universe: ['Same universe', 'Same universe'],
  companion: ['Companion', 'Companion'],
  contains: ['Contains', 'Part of'],
  precedes: ['Read before', 'Read after'],
};

/** What the dropdown offers, phrased from the page you are standing on. */
const RELATION_OPTION: Record<WorkRelation, string> = {
  same_universe: 'Same universe',
  companion: 'Companion',
  contains: 'Contains it',
  precedes: 'Read before it',
};

function label(r: RelatedWork): string {
  const pair = RELATION_LABEL[r.relation];
  return r.outgoing ? pair[0] : pair[1];
}

/*
 * ⚠️ What a `contains` link does NOT mean: a second copy. An omnibus is one
 * object and counts once; the books inside it earn no count (owner, 2026-08-12).
 * The mark says "Contains" / "Part of" and nothing more.
 */

export function Related({
  workId,
  workTitle,
  canEdit,
  onOpen,
}: {
  workId: number;
  workTitle: string;
  canEdit: boolean;
  onOpen: (id: number) => void;
}) {
  const [related, setRelated] = useState<RelatedWork[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    api
      .relations(workId)
      .then((r) => setRelated(r.related))
      .catch((err: unknown) => setError(describeError(err)));
  }, [workId]);

  useEffect(load, [load]);

  async function unlink(relationId: number) {
    setBusy(relationId);
    try {
      await api.deleteRelation(relationId);
      load();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(null);
    }
  }

  // Nothing linked and nothing to link with: stay quiet rather than showing an
  // empty section on 117 book pages.
  if (!canEdit && (!related || related.length === 0)) return null;

  return (
    <section className="panel">
      <h3>Related books</h3>

      {related && related.length > 0 ? (
        <ul className="plain">
          {related.map((r) => (
            <li key={r.relationId}>
              <div className="related">
                <button className="related__book" onClick={() => onOpen(r.workId)}>
                  <Cover src={r.coverUrl} title={r.title} size="row" />
                  <span className="row-open__text">
                    <span className="row-open__head">
                      <span className="mark mark--relation">{label(r)}</span>
                      <strong>{r.title}</strong>
                    </span>
                    <span className="muted small">{r.authors}</span>
                    {r.series && (
                      <span className="series-tag">
                        {r.series}
                        {r.seriesIndexDisplay ? <b> {r.seriesIndexDisplay}</b> : null}
                      </span>
                    )}
                    {r.note && <span className="muted small">{r.note}</span>}
                  </span>
                </button>
                {canEdit && (
                  <button
                    className="chip"
                    disabled={busy === r.relationId}
                    onClick={() => void unlink(r.relationId)}
                  >
                    Unlink
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Nothing linked.</p>
      )}

      {error && <p className="notice notice--bad small">{error}</p>}

      {canEdit && (
        <>
          <button onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : 'Link a book'}</button>
          {adding && (
            <AddRelation
              workId={workId}
              workTitle={workTitle}
              existing={related ?? []}
              onSaved={(next) => {
                setRelated(next);
                setAdding(false);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

/**
 * Pick another book from the catalog and say how it is connected.
 *
 * ⚠️ It searches the catalog rather than accepting a typed name. A relation is
 * between two rows; a typed name would need creating a work to point at, and
 * `POST /api/works` deliberately does not dedupe, so a typo would mint a second
 * copy of a book already on the shelf. The sibling project's `AddRelated` panel
 * does accept typed names — it has a `lookup` rung that can propose a real
 * product; this app has none for books, so the honest thing is to require that
 * the other book already be catalogued.
 */
function AddRelation({
  workId,
  workTitle,
  existing,
  onSaved,
}: {
  workId: number;
  workTitle: string;
  existing: RelatedWork[];
  onSaved: (next: RelatedWork[]) => void;
}) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<WorkSummary[]>([]);
  const [picked, setPicked] = useState<WorkSummary | null>(null);
  const [relation, setRelation] = useState<WorkRelation>('same_universe');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    // Debounced against the same endpoint the collection uses, so the search
    // that finds a book here is the search that finds it everywhere.
    const t = setTimeout(() => {
      api
        .collection({ q, pageSize: 10 })
        .then((r) => setHits(r.rows.filter((w) => w.id !== workId)))
        .catch(() => setHits([]));
    }, 220);
    return () => clearTimeout(t);
  }, [q, workId]);

  async function save() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const { related } = await api.addRelation(workId, {
        toWorkId: picked.id,
        relation,
        note: note.trim() || null,
      });
      onSaved(related);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPicked(null);
        }}
        placeholder="Title, author or series…"
        aria-label="Search the catalog"
        autoFocus
      />

      {!picked && hits.length > 0 && (
        <ul className="picker">
          {hits.map((w) => (
            <li key={w.id}>
              <button className="picker__hit" onClick={() => setPicked(w)}>
                <strong>{w.title}</strong>
                <span className="muted small">{w.authors}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!picked && q.trim().length >= 2 && hits.length === 0 && (
        <p className="muted small">Not in the catalog. Add it first.</p>
      )}

      {picked && (
        <>
          <p className="muted small">
            Linking <strong>{workTitle}</strong> to <strong>{picked.title}</strong>.
          </p>
          <label className="field">
            <span className="field__label">How</span>
            <select value={relation} onChange={(e) => setRelation(e.target.value as WorkRelation)}>
              {WORK_RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {RELATION_OPTION[r]}
                </option>
              ))}
            </select>
          </label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Note"
          />
          {/* CUT 2026-09-07 (grey-paragraph audit item 60 — the existing link
              is visible in the list above). */}
          {error && <p className="notice notice--bad small">{error}</p>}
          <button className="primary" onClick={() => void save()} disabled={busy}>
            {busy ? 'Linking…' : 'Link them'}
          </button>
        </>
      )}
    </div>
  );
}
