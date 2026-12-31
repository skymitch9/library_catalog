import { useState } from 'react';

/**
 * Two-click delete, ported from the sibling catalog's `ConfirmButton`.
 *
 * Not `window.confirm`: a native dialog blocks the page and reads as heavier
 * than the action deserves. Moved here from `Editions.tsx` on 2026-12-31, when
 * removing a COPY became its second caller: that button deleted on one tap.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  disabled,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button className="chip" disabled={disabled} onClick={() => setArmed(true)}>
        {label}
      </button>
    );
  }

  return (
    <span className="row-tight">
      <button className="chip danger" disabled={disabled} onClick={onConfirm}>
        {confirmLabel}
      </button>
      <button className="chip" disabled={disabled} onClick={() => setArmed(false)}>
        Cancel
      </button>
    </span>
  );
}
