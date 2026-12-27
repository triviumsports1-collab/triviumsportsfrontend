"use client";

import { ConfirmAction, outcomeOf, ReasonAction } from "@/components/saas/decide";
import { StatusBadge } from "@/components/saas/status-badge";
import type { PayAdjustment } from "@/lib/api/types";
import { decideAdjustmentAction } from "@/lib/saas/actions";
import { byText, lastOf, type HistoryByRecord } from "@/lib/saas/finance-history";
import { clubWarning } from "@/lib/saas/margin-text";
import { formatRate, formatSignedMinor } from "@/lib/saas/money";
import { momentText } from "@/lib/saas/payment-text";
import { decisionBadge } from "@/lib/saas/status";

function describe(row: PayAdjustment): string {
  if (row.kind === "MINUTES") return `Minutes corrected to ${row.newMinutes ?? "?"} (${row.minutes > 0 ? "+" : ""}${row.minutes} min)`;
  if (row.kind === "RATE" && row.newRateMinorPerHour === null) return "Pay rate corrected";
  if (row.kind === "RATE") return `Rate corrected to ${formatRate(row.newRateMinorPerHour, row.currency)}`;
  return "Fixed amount";
}

/** Pay corrections. Finance decides the ones somebody else proposed. Only finance passes a history with names. */
export function AdjustmentList({ rows, canDecide, history = {} }: { rows: PayAdjustment[]; canDecide: boolean; history?: HistoryByRecord }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const waiting = canDecide && row.status === "PROPOSED";
        const proposed = byText(lastOf(history[row.id], "PAY_ADJUSTMENT_PROPOSE"), row.proposedByMe);
        const decided = byText(lastOf(history[row.id], "PAY_ADJUSTMENT_APPROVE", "PAY_ADJUSTMENT_REJECT"));
        return (
          <li key={row.id} className="grid gap-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">
                {row.coachName ?? "Coach without a profile name"} · {describe(row)}
              </span>
              {row.amountMinor !== null ? (
                <span className="font-semibold tabular-nums">{formatSignedMinor(row.amountMinor, row.currency)}</span>
              ) : (
                <span className="text-ink-muted">Amount visible to finance</span>
              )}
            </div>
            <div>
              <StatusBadge {...decisionBadge(row.status)} />
            </div>
            <p className="break-words">{row.reason}</p>
            <p className="break-words text-ink-muted">
              Proposed {momentText(row.proposedAt)}
              {proposed}
              {row.decidedAt ? ` · decided ${momentText(row.decidedAt)}${decided}` : ""}
              {row.timesheetId ? " · for one hours entry" : ""}
              {row.decisionNote ? ` · note: ${row.decisionNote}` : ""}
            </p>
            {waiting && row.kind === "MINUTES" ? (
              <p className="text-ink-muted">This changes the coach&apos;s pay only. The club&apos;s bill stays the same.</p>
            ) : null}
            <Warning row={row} />
            {waiting && !row.proposedByMe ? <DecideButtons row={row} /> : null}
            {waiting && row.proposedByMe ? (
              <p className="text-ink-muted">You proposed this, so another finance person has to decide it.</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Warning({ row }: { row: PayAdjustment }) {
  const text = clubWarning(row);
  return text ? (
    <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-ink">
      <span className="font-semibold">Warning:</span> {text}
    </p>
  ) : null;
}

function DecideButtons({ row }: { row: PayAdjustment }) {
  const coach = row.coachName ?? "Coach without a profile name";
  const amount = row.amountMinor === null ? "" : ` ${formatSignedMinor(row.amountMinor, row.currency)}`;
  const decide = async (decision: "approve" | "reject", note?: string) =>
    outcomeOf(await decideAdjustmentAction({ adjustmentId: row.id, decision, version: row.version, note }));
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        label={`Approve${amount}`}
        about={coach}
        title={`Approve this correction${amount ? ` of${amount}` : ""}?`}
        confirm="Approve correction"
        done="Correction approved."
        run={() => decide("approve")}
      >
        <p>
          {describe(row)}. It is added to {coach}&apos;s pay in the current open period, and the coach sees the reason: “{row.reason}”
        </p>
        <Warning row={row} />
        <p>It cannot be undone, only corrected again.</p>
      </ConfirmAction>
      <ReasonAction
        label="Reject"
        about={`${coach}${amount}`}
        title="Reject this correction?"
        question="Why is it rejected?"
        most={1024}
        done="Correction rejected."
        run={(note) => decide("reject", note)}
      >
        The coach&apos;s pay does not change.
      </ReasonAction>
    </div>
  );
}
