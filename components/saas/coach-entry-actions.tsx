"use client";

import { useState } from "react";
import { disputeTimesheetAction, withdrawTimesheetAction } from "@/lib/saas/actions";
import type { Timesheet } from "@/lib/api/types";

const MIN_REASON = 10;

/** Withdraw (draft or submitted) and dispute (declined, once). Shown when the review workflow is on. */
export function CoachEntryActions({ timesheet }: { timesheet: Timesheet }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const canWithdraw = timesheet.status === "DRAFT" || timesheet.status === "SUBMITTED";
  const canDispute = timesheet.status === "REJECTED" && !timesheet.disputeReason;
  if (!canWithdraw && !canDispute) return null;
  const reasonId = `dispute-reason-${timesheet.id}`;
  const tooShort = reason.trim().length < MIN_REASON;

  return (
    <div className="grid gap-2">
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {canWithdraw ? (
        <button
          type="button"
          disabled={pending}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
          onClick={async () => {
            if (!window.confirm("Withdraw this entry? It stays on record but will not be paid.")) return;
            setPending(true);
            const result = await withdrawTimesheetAction(timesheet.id, timesheet.version);
            setPending(false);
            if (!result.ok) setError(result.problem?.detail ?? "Could not withdraw");
          }}
        >
          Withdraw
        </button>
      ) : null}
      {canDispute && !disputing ? (
        <button
          type="button"
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
          onClick={() => setDisputing(true)}
        >
          Dispute
        </button>
      ) : null}
      {canDispute && disputing ? (
        <form
          className="grid gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            if (tooShort) return;
            setPending(true);
            const result = await disputeTimesheetAction(timesheet.id, reason.trim(), timesheet.version);
            setPending(false);
            if (!result.ok) {
              setError(result.problem?.detail ?? "Could not send the dispute");
              return;
            }
            setDisputing(false);
          }}
        >
          <label htmlFor={reasonId} className="text-sm font-medium">
            Why the decision is wrong (Trivium and the club will see this; you can dispute once)
          </label>
          <textarea
            id={reasonId}
            value={reason}
            maxLength={1024}
            required
            onChange={(event) => setReason(event.target.value)}
            className="min-h-20 w-full rounded-xl border border-line px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending || tooShort}
              className="min-h-11 rounded-full bg-ink px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Send dispute
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
              onClick={() => setDisputing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
