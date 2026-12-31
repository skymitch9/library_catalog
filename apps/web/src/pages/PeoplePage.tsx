import { useCallback, useEffect, useState } from 'react';
import { api, type Me, type Person } from '../api.js';
import { describeError } from '../lib/errors.js';

/**
 * Who is in, and what they may do — READ-ONLY.
 *
 * ⚠️ **Made read-only 2026-08-16.** This page used to be where roles were
 * granted and revoked. It no longer writes anything: the owner's decision
 * (2026-08-16) was *"remove all people stuff from the individual sites and
 * have it all redirect back to the admin page on heygabi,"* refined to
 * **read-only rather than a hard redirect** for a specific reason —
 * heygabi.ai/admin is itself gated on being an *estate approver*, and an app
 * `admin` (this repo's own delegated role, `manageUsers`) is not guaranteed
 * to be one. A redirect would bounce exactly the person the `admin` rung was
 * created to delegate to. Read-only keeps this screen useful — everyone who
 * could always see it still can — while leaving mutation to exactly one
 * place.
 *
 * ## What changed
 *
 * Removed entirely: every role button (`Make member` / `Make admin` / …,
 * `Revoke`), the last-owner self-demotion guard that only existed to grey
 * those buttons, and `setRole`/`onSelfChanged` — there is nothing here left
 * for a changed-own-role redirect to react to.
 *
 * Kept: the roster itself — name, email, role, first-seen date, review name
 * — exactly as it rendered before, plus the per-person link to
 * heygabi.ai/admin (now doubled by one at the top of the page, since it is
 * the only way left to act on anything shown here).
 *
 * ⚠️ **The server-side routes are unchanged and still load-bearing.**
 * `GET /api/users` (still called, for the read) and
 * `PATCH /api/users/:id/role` (no longer called from here, but still gated
 * by `requireCapability('manageUsers')` in `apps/worker/src/routes/users.ts`)
 * are exactly how heygabi.ai/admin's federation edits this app's roles —
 * removing or weakening either would break the estate admin page, not just
 * this one.
 */
export function PeoplePage({ me }: { me: Me }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .users()
      .then((r) => setPeople(r.users))
      .catch((err: unknown) => setError(describeError(err)));
  }, []);

  useEffect(load, [load]);

  if (error && !people) return <main className="centre">Couldn’t load: {error}</main>;
  if (!people) return <main className="muted">Loading…</main>;

  // ⚠️ A lend placeholder (migration 0490) is `pending` too, but nobody is
  // waiting: they have never signed in. Counting them would announce a queue
  // that does not exist.
  const pending = people.filter((p) => p.role === 'pending' && !p.placeholder);

  return (
    <main>
      <h2>People</h2>
      {/* The one write path left, where the role buttons used to be. */}
      <p className="notice">
        <strong>
          <a href="https://heygabi.ai/admin" target="_blank" rel="noreferrer">
            Manage roles at heygabi.ai/admin →
          </a>
        </strong>
      </p>

      {pending.length > 0 && (
        <p className="notice">
          <strong>
            {pending.length} waiting for approval
          </strong>
        </p>
      )}

      {error && <p className="notice notice--bad small">{error}</p>}

      <ul className="plain people">
        {people.map((p) => {
          const isMe = p.email === me.email;

          return (
            <li key={p.id}>
              <div className="person">
                <div className="person__id">
                  <strong>{p.displayName || p.email}</strong>
                  {p.displayName && <span className="muted small">{p.email}</span>}
                  {p.placeholder ? (
                    <span className="muted small">Never signed in</span>
                  ) : (
                    <span className="muted small">
                      first seen {p.firstSeenAt.replace('T', ' ').slice(0, 16)}
                      {p.reviewName ? ` · reviews as ${p.reviewName}` : ''}
                    </span>
                  )}
                  <a
                    className="muted small"
                    href={`https://heygabi.ai/admin#member=${encodeURIComponent(p.email)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Estate admin →
                  </a>
                </div>

                {p.placeholder ? (
                  <span className="mark">borrower</span>
                ) : (
                  <span className={`mark mark--role mark--role-${p.role}`}>
                    {p.role}
                  </span>
                )}

                {isMe && <span className="muted small">you</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
