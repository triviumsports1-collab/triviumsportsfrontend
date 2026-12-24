"use client";

import { useState } from "react";
import { ReasonForm } from "@/components/saas/payments/reason-form";
import type { PaymentProblem, PaymentProblems } from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { replayEventAction, resolveProblemAction } from "@/lib/saas/payment-actions";
import { PROBLEM_TEXT, invoiceName, momentText } from "@/lib/saas/payment-text";

export function PaymentProblemList({ rows }: { rows: PaymentProblem[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <ProblemRow key={row.id} row={row} />
      ))}
    </ul>
  );
}

function ProblemRow({ row }: { row: PaymentProblem }) {
  const [closing, setClosing] = useState(false);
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
    <li className="grid gap-2 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{text.title}</span>
        {row.amountMinor !== null && row.currency ? (
          <span className="font-semibold tabular-nums">{formatMinor(row.amountMinor, row.currency)}</span>
        ) : null}
      </div>
      <p className="text-ink-muted">{about}</p>
      {row.providerPaymentId ? (
        <p className="break-all text-xs text-ink-muted">Look it up with the payment provider: {row.providerPaymentId}</p>
      ) : null}
      {!row.open ? (
        <p className="text-ink-muted">
          Closed{row.resolvedAt ? ` ${momentText(row.resolvedAt)}` : ""}
          {row.resolutionNote ? `: ${row.resolutionNote}` : ""}
        </p>
      ) : (
        <>
          <p>{text.help}</p>
          {closing ? (
            <ReasonForm
              label="What did you do about it?"
              help="Closing this moves no money. Do that with the payment provider first."
              submit="Mark as dealt with"
              onSubmit={(reason) => resolveProblemAction(row.id, reason)}
              onDone={() => setClosing(false)}
              onCancel={() => setClosing(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setClosing(true)}
              aria-label={`Mark as dealt with: ${text.title}, ${about}`}
              className="min-h-11 justify-self-start rounded-full border border-line px-4 font-medium"
            >
              Mark as dealt with
            </button>
          )}
        </>
      )}
    </li>
  );
}

export function FailedEventList({ rows }: { rows: PaymentProblems["failedEvents"] }) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="break-words font-medium">{row.type}</p>
              <p className="break-words text-ink-muted">
                Received {momentText(row.receivedAt)} · tried {row.attempts} {row.attempts === 1 ? "time" : "times"}
                {row.error ? ` · ${row.error}` : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={pending !== null}
              onClick={async () => {
                setPending(row.id);
                setError(null);
                const result = await replayEventAction(row.id);
                setPending(null);
                if (!result.ok) setError(result.detail ?? "It still did not go through.");
              }}
              aria-label={`Try again: ${row.type}, received ${momentText(row.receivedAt)}`}
              className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
            >
              {pending === row.id ? "Trying…" : "Try again"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
