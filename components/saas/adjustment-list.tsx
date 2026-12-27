"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/saas/status-badge";
import type { PayAdjustment } from "@/lib/api/types";
import { decideAdjustmentAction } from "@/lib/saas/actions";
import { clubWarning } from "@/lib/saas/margin-text";
import { formatRate, formatSignedMinor } from "@/lib/saas/money";
import type { Badge } from "@/lib/saas/status";
import { formatDate } from "@/lib/saas/time-format";

const ADJUSTMENT_BADGE: Record<PayAdjustment["status"], Badge> = {
  PROPOSED: { label: "Waiting for approval", tone: "waiting" },
  APPROVED: { label: "Approved", tone: "good" },
  REJECTED: { label: "Rejected", tone: "quiet" },
};

function describe(row: PayAdjustment): string {
  if (row.kind === "MINUTES") return `Minutes corrected to ${row.newMinutes ?? "?"} (${row.minutes > 0 ? "+" : ""}${row.minutes} min)`;
  if (row.kind === "RATE" && row.newRateMinorPerHour === null) return "Pay rate corrected";
  if (row.kind === "RATE") return `Rate corrected to ${formatRate(row.newRateMinorPerHour, row.currency)}`;
  return "Fixed amount";
}

/** Adjustment proposals. Finance can approve or reject proposals made by someone else. */
export function AdjustmentList({ rows, canDecide }: { rows: PayAdjustment[]; canDecide: boolean }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <li key={row.id} className="grid gap-2 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium">
              {row.coachName ?? "Coach without a profile name"} · {describe(row)}
            </span>
            {row.amountMinor !== null ? (
              <span className="tabular-nums font-semibold">{formatSignedMinor(row.amountMinor, row.currency)}</span>
            ) : (
              <span className="text-ink-muted">Amount visible to finance</span>
            )}
          </div>
          <div>
            <StatusBadge {...ADJUSTMENT_BADGE[row.status]} />
          </div>
          <p>{row.reason}</p>
          <p className="text-ink-muted">
            Proposed {formatDate(row.proposedAt.slice(0, 10))}
            {row.proposedByMe ? " by you" : ""}
            {row.timesheetId ? " · for one hours entry" : ""}
            {row.decisionNote ? ` · note: ${row.decisionNote}` : ""}
          </p>
          {canDecide && row.status === "PROPOSED" && row.kind === "MINUTES" ? (
            <p className="text-xs">This changes the coach&apos;s pay only. The club&apos;s bill stays the same.</p>
          ) : null}
          {clubWarning(row) ? (
            <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-ink">
              <span className="font-semibold">Warning:</span> {clubWarning(row)}
            </p>
          ) : null}
          {canDecide && row.status === "PROPOSED" && !row.proposedByMe ? <DecideButtons row={row} /> : null}
          {canDecide && row.status === "PROPOSED" && row.proposedByMe ? (
            <p className="text-xs text-ink-muted">Another finance person must decide your own proposal.</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function DecideButtons({ row }: { row: PayAdjustment }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noteId = `reject-note-${row.id}`;

  async function decide(decision: "approve" | "reject") {
    setPending(true);
    const result = await decideAdjustmentAction({
      adjustmentId: row.id,
      decision,
      version: row.version,
      note: note.trim() || undefined,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.problem?.detail ?? "Could not save the decision");
    }
  }

  return (
    <div className="grid gap-2">
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {rejecting ? (
        <>
          <label htmlFor={noteId} className="font-medium">
            Why is it rejected?
          </label>
          <input
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.currentTarget.value)}
            minLength={5}
            maxLength={1024}
            className="min-h-11 rounded-xl border border-line px-3"
          />
        </>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!rejecting ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => decide("approve")}
            className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
          >
            Approve{row.amountMinor !== null ? ` ${formatSignedMinor(row.amountMinor, row.currency)}` : ""}
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending || (rejecting && note.trim().length < 5)}
          onClick={() => (rejecting ? decide("reject") : setRejecting(true))}
          className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
        >
          {rejecting ? "Confirm reject" : "Reject"}
        </button>
        {rejecting ? (
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className="min-h-11 rounded-full border border-line px-4 font-medium"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
}
