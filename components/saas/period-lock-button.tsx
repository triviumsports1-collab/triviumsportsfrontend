"use client";

import { useState } from "react";
import { lockPayPeriodAction } from "@/lib/saas/actions";

/** Locks a closed pay period after an explicit confirmation. Locking cannot be undone. */
export function PeriodLockButton({ periodId, label }: { periodId: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checkId = `lock-confirm-${periodId}`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
      >
        Lock period
      </button>
    );
  }

  return (
    <div className="grid max-w-sm gap-2 rounded-xl border border-line bg-canvas p-3 text-sm">
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      <p>
        Locking <span className="font-medium">{label}</span> freezes its pay records for good. Later fixes go into an
        open period as adjustments.
      </p>
      <label htmlFor={checkId} className="flex min-h-11 items-center gap-2">
        <input
          id={checkId}
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.currentTarget.checked)}
          className="h-5 w-5"
        />
        I have checked the totals. Lock it.
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!confirmed || pending}
          onClick={async () => {
            setPending(true);
            const result = await lockPayPeriodAction(periodId);
            setPending(false);
            if (!result.ok) {
              setError(result.problem?.detail ?? "Could not lock this period");
              return;
            }
            setOpen(false);
          }}
          className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
        >
          {pending ? "Locking…" : "Lock period"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setConfirmed(false);
          }}
          className="min-h-11 rounded-full border border-line px-4 font-medium"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
