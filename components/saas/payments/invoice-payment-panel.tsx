"use client";

import { useState } from "react";
import { OfflinePaymentFields, readOfflinePayment } from "@/components/saas/payments/offline-payment-fields";
import { ReasonForm } from "@/components/saas/payments/reason-form";
import type { FinanceInvoice, InvoicePayment } from "@/lib/api/types";
import { formatMinor, parseMajorToMinor } from "@/lib/saas/money";
import {
  decideInvoicePaymentAction,
  paymentHistoryAction,
  recordInvoicePaymentAction,
} from "@/lib/saas/payment-actions";
import { PAYMENT_STATUS_TEXT, momentText, paidWith } from "@/lib/saas/payment-text";

const OUTLINE = "min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60";
const PRIMARY = "min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60";

type Mode = "record" | "reject" | "void" | null;

/** Everything finance can do about the payment of one invoice. */
export function InvoicePaymentPanel({ row, manualOn, today }: { row: FinanceInvoice; manualOn: boolean; today: string }) {
  const [mode, setMode] = useState<Mode>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [history, setHistory] = useState<InvoicePayment[] | null>(null);
  const { payment } = row;
  const checking = payment?.status === "AWAITING_APPROVAL";
  const recordable =
    manualOn &&
    row.balanceCents > 0 &&
    (row.status === "ISSUED" || row.status === "PAST_DUE") &&
    !checking &&
    payment?.status !== "PROCESSING";
  const voidable = manualOn && payment?.status === "SUCCEEDED" && payment.channel === "OFFLINE" && row.status === "PAID";
  const about = `${row.organizationName}, ${row.invoiceNumber ?? row.periodStart}`;

  function open(next: Mode) {
    setMode(next);
    setError(null);
    setSaved(null);
  }

  function done(message: string) {
    setMode(null);
    setHistory(null);
    setSaved(message);
  }

  async function approve(id: string) {
    setPending(true);
    setError(null);
    const result = await decideInvoicePaymentAction(id, "approve");
    setPending(false);
    if (result.ok) done("Approved. The invoice is paid.");
    else setError(result.detail ?? "Could not approve this payment");
  }

  async function record(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amountCents = parseMajorToMinor(String(data.get("amount") ?? ""));
    if (amountCents !== row.balanceCents) {
      setError(
        `The amount has to be exactly ${formatMinor(row.balanceCents, row.currency)}, which is what is owed. If less arrived, credit the difference first or ask the club for the rest.`,
      );
      return;
    }
    setPending(true);
    setError(null);
    const result = await recordInvoicePaymentAction(row.id, { amountCents, ...readOfflinePayment(data) });
    setPending(false);
    if (result.ok) done("Payment saved.");
    else setError(result.detail ?? "Could not save this payment");
  }

  async function toggleHistory() {
    if (history) {
      setHistory(null);
      return;
    }
    setPending(true);
    setError(null);
    const result = await paymentHistoryAction(row.id);
    setPending(false);
    if (result.ok && result.payments) setHistory(result.payments);
    else setError(result.detail ?? "Could not load the payments");
  }

  return (
    <div className="grid gap-2">
      {payment ? (
        <p className="text-ink-muted">
          <span className="font-medium text-ink">Payment: {PAYMENT_STATUS_TEXT[payment.status].toLowerCase()}</span>
          {payment.status === "SUCCEEDED" || checking ? ` · ${paidWith(payment)}` : ""}
          {payment.refundedMinor > 0 ? ` · ${formatMinor(payment.refundedMinor, payment.currency)} refunded` : ""}
          {payment.reversalReason ? ` · ${payment.reversalReason}` : ""}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {saved ? <p role="status">{saved}</p> : null}
      {checking && payment.recordedByMe ? (
        <p className="text-xs text-ink-muted">A different person has to approve a payment you recorded.</p>
      ) : null}
      {mode === null ? (
        <div className="flex flex-wrap gap-2">
          {checking && !payment.recordedByMe ? (
            <button type="button" disabled={pending} onClick={() => approve(payment.id)} className={PRIMARY}>
              Approve {formatMinor(payment.amountMinor, payment.currency)}
            </button>
          ) : null}
          {checking ? (
            <button type="button" disabled={pending} onClick={() => open("reject")} className={OUTLINE}>
              {payment.recordedByMe ? "Withdraw" : "Reject"}
            </button>
          ) : null}
          {recordable ? (
            <button type="button" onClick={() => open("record")} aria-label={`Record payment: ${about}`} className={PRIMARY}>
              Record payment
            </button>
          ) : null}
          {voidable ? (
            <button type="button" onClick={() => open("void")} aria-label={`Void payment: ${about}`} className={OUTLINE}>
              Void payment
            </button>
          ) : null}
          {payment ? (
            <button type="button" disabled={pending} aria-expanded={history !== null} onClick={toggleHistory} className={OUTLINE}>
              {history ? "Hide payments" : "All payments"}
            </button>
          ) : null}
        </div>
      ) : null}
      {mode === "record" ? (
        <form onSubmit={record} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
          <label className="grid gap-1 font-medium sm:col-span-2 sm:max-w-xs">
            Amount received ({row.currency})
            <input
              name="amount"
              inputMode="decimal"
              required
              autoFocus
              autoComplete="off"
              placeholder={(row.balanceCents / 100).toFixed(2)}
              className="min-h-11 w-full rounded-xl border border-line px-3 font-normal"
            />
          </label>
          <OfflinePaymentFields today={today} dateLabel="Date it arrived" />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={pending} className={PRIMARY}>
              {pending ? "Saving…" : "Save payment"}
            </button>
            <button type="button" onClick={() => open(null)} className={OUTLINE}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      {payment && (mode === "reject" || mode === "void") ? (
        <ReasonForm
          label={mode === "void" ? "Why was this payment wrong?" : "Why is it not approved?"}
          help={
            mode === "void"
              ? "The invoice is owed again and the record stays in the history. Use this for mistakes, not for refunds."
              : undefined
          }
          submit={mode === "void" ? "Void payment" : payment.recordedByMe ? "Withdraw" : "Reject"}
          onSubmit={(reason) => decideInvoicePaymentAction(payment.id, mode, reason)}
          onDone={() => done(mode === "void" ? "Voided. The invoice is owed again." : "Saved. The invoice is still owed.")}
          onCancel={() => open(null)}
        />
      ) : null}
      {history ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {history.map((item) => (
            <li key={item.id} className="grid gap-1 px-3 py-2">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{PAYMENT_STATUS_TEXT[item.status]}</span>
                <span className="tabular-nums">{formatMinor(item.amountMinor, item.currency)}</span>
              </div>
              <p className="text-ink-muted">
                Started {momentText(item.createdAt)} · {paidWith(item)}
                {item.note ? ` · note: ${item.note}` : ""}
                {item.reversalReason ? ` · reason: ${item.reversalReason}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
