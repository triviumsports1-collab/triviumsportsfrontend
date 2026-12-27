"use client";

import { ConfirmAction, ReasonAction } from "@/components/saas/decide";
import { RecordHistory } from "@/components/saas/record-history";
import { StatusBadge } from "@/components/saas/status-badge";
import type { PaymentProblem, PaymentProblems } from "@/lib/api/types";
import type { HistoryByRecord } from "@/lib/saas/finance-history";
import { formatMinor } from "@/lib/saas/money";
import { replayEventAction, resolveProblemAction } from "@/lib/saas/payment-actions";
import { PROBLEM_TEXT, invoiceName, momentText, momentTimeText } from "@/lib/saas/payment-text";

export function PaymentProblemList({ rows, history }: { rows: PaymentProblem[]; history: HistoryByRecord }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const text = PROBLEM_TEXT[row.kind];
        const about = [
          row.organizationName,
          row.periodStart && row.periodEnd
            ? invoiceName({ invoiceNumber: row.invoiceNumber, periodStart: row.periodStart, periodEnd: row.periodEnd })
            : null,
          momentText(row.createdAt),
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={row.id} className="grid gap-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {text.title}
                <StatusBadge {...(row.open ? { label: "Open", tone: "problem" } : { label: "Dealt with", tone: "good" })} />
              </span>
              {row.amountMinor !== null && row.currency ? (
                <span className="font-semibold tabular-nums">{formatMinor(row.amountMinor, row.currency)}</span>
              ) : null}
            </div>
            <p className="text-ink-muted">{about}</p>
            {row.providerPaymentId ? (
              <p className="break-all text-xs text-ink-muted">Look it up with the payment provider: {row.providerPaymentId}</p>
            ) : null}
            {row.open ? (
              <>
                <p>{text.help}</p>
                <div>
                  <ReasonAction
                    label="Mark as dealt with"
                    about={`${text.title}, ${about}`}
                    title="Mark this problem as dealt with?"
                    question="What did you do about it?"
                    done="Problem marked as dealt with."
                    run={(reason) => resolveProblemAction(row.id, reason)}
                  >
                    Closing this moves no money. Do that with the payment provider first.
                  </ReasonAction>
                </div>
              </>
            ) : (
              <p className="break-words text-ink-muted">
                Closed{row.resolvedAt ? ` ${momentText(row.resolvedAt)}` : ""}
                {row.resolutionNote ? `: ${row.resolutionNote}` : ""}
              </p>
            )}
            <RecordHistory entries={history[row.id]} />
          </li>
        );
      })}
    </ul>
  );
}

export function FailedEventList({ rows }: { rows: PaymentProblems["failedEvents"] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <div className="min-w-0">
            <p className="break-words font-medium">{row.type}</p>
            <p className="break-words text-ink-muted">
              Received {momentTimeText(row.receivedAt)} · tried {row.attempts} {row.attempts === 1 ? "time" : "times"}
              {row.error ? ` · ${row.error}` : ""}
            </p>
          </div>
          <ConfirmAction
            label="Try again"
            about={`${row.type}, received ${momentTimeText(row.receivedAt)}`}
            title="Process this update again?"
            done="The update went through."
            quiet
            run={() => replayEventAction(row.id)}
          >
            <p>It is read again exactly as it arrived. If it was already counted, nothing changes: no payment is counted twice.</p>
          </ConfirmAction>
        </li>
      ))}
    </ul>
  );
}
