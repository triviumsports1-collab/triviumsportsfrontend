"use client";

import { useState } from "react";
import { endPlacementAction } from "@/lib/saas/actions";

/** Ends a placement: the coach can log hours up to and including the end date, never after. */
export function EndPlacementButton({ placementId, startsOn }: { placementId: string; startsOn: string | null }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dateId = `end-date-${placementId}`;
  const reasonId = `end-reason-${placementId}`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
      >
        End placement
      </button>
    );
  }

  return (
    <form
      className="grid min-w-64 gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setPending(true);
        const result = await endPlacementAction(
          placementId,
          String(data.get("endsOn")),
          String(data.get("reason") ?? "").trim(),
        );
        setPending(false);
        if (!result.ok) {
          setError(result.problem?.detail ?? "Could not end the placement");
          return;
        }
        setOpen(false);
        setError(null);
      }}
    >
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <label htmlFor={dateId} className="text-sm font-medium">
        Last working day
      </label>
      <input
        id={dateId}
        name="endsOn"
        type="date"
        required
        min={startsOn ?? undefined}
        className="min-h-11 rounded-xl border border-line px-3"
      />
      <label htmlFor={reasonId} className="text-sm font-medium">
        Reason
      </label>
      <input
        id={reasonId}
        name="reason"
        required
        minLength={3}
        maxLength={255}
        className="min-h-11 rounded-xl border border-line px-3"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {pending ? "Ending…" : "Confirm end"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
