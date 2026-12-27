"use client";

import { useState, type ReactNode } from "react";
import { ConfirmAction, ReasonAction } from "@/components/saas/decide";
import { Field, inputClass } from "@/components/saas/field";
import { Modal } from "@/components/saas/modal";
import { OfflinePaymentFields, readOfflinePayment } from "@/components/saas/payments/offline-payment-fields";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { StatusBadge } from "@/components/saas/status-badge";
import { useToast } from "@/components/saas/toast";
import type { FinanceInvoice, InvoicePayment } from "@/lib/api/types";
import { formatMinor, parseMajorToMinor } from "@/lib/saas/money";
import {
  decideInvoicePaymentAction,
  paymentHistoryAction,
  recordInvoicePaymentAction,
  type PaymentResult,
} from "@/lib/saas/payment-actions";
import { PAYMENT_STATUS_TEXT, momentText, paidWith } from "@/lib/saas/payment-text";
import { paymentBadge } from "@/lib/saas/status";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/** Everything finance can do about the payment of one invoice. `children` are the other buttons of the same row. */
export function InvoicePaymentPanel({
  row,
  about,
  manualOn,
  today,
  children,
}: {
  row: FinanceInvoice;
  about: string;
  manualOn: boolean;
  today: string;
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function toggleHistory() {
    if (history) {
      setHistory(null);
      return;
    }
    setPending(true);
    setError(null);
    const result = await paymentHistoryAction(row.id).catch((): PaymentResult & { payments?: InvoicePayment[] } => ({ ok: false }));
    setPending(false);
    if (result.ok && result.payments) setHistory(result.payments);
    else setError(result.detail ?? "Could not load the payments");
  }

  /** The list below was loaded before this change. */
  async function decide(id: string, decision: "approve" | "reject" | "void", reason?: string) {
    const result = await decideInvoicePaymentAction(id, decision, reason);
    if (result.ok) setHistory(null);
    return result;
  }

  const amount = payment ? formatMinor(payment.amountMinor, payment.currency) : "";
  return (
    <div className="grid gap-2">
      {payment ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted">
          <span>Payment</span>
          <StatusBadge {...paymentBadge(payment.status)} />
          {payment.status === "SUCCEEDED" || checking ? <span>{paidWith(payment)}</span> : null}
          {payment.refundedMinor > 0 ? <span>{formatMinor(payment.refundedMinor, payment.currency)} refunded</span> : null}
          {payment.reversalReason ? <span className="break-words">{payment.reversalReason}</span> : null}
        </p>
      ) : null}
      {checking && payment.recordedByMe ? (
        <p className="text-ink-muted">You recorded this payment, so another finance person has to approve it.</p>
      ) : null}
      <ProblemAlert detail={error} />
      <div className="flex flex-wrap items-start gap-2 empty:hidden">
        {checking && !payment.recordedByMe ? (
          <ConfirmAction
            label={`Approve ${amount}`}
            about={about}
            title={`Approve the payment of ${amount}?`}
            confirm="Approve payment"
            done="Approved. The invoice is paid."
            run={() => decide(payment.id, "approve")}
          >
            <p>
              {row.organizationName} paid by {paidWith(payment)}. Approve only if you have seen the money arrive.
            </p>
            <p>The invoice then counts as paid. A mistake can be voided later, with a reason.</p>
          </ConfirmAction>
        ) : null}
        {checking ? (
          <ReasonAction
            label={payment.recordedByMe ? "Withdraw" : "Reject"}
            about={about}
            title={payment.recordedByMe ? `Withdraw the payment of ${amount}?` : `Reject the payment of ${amount}?`}
            question="Why is it not approved?"
            done="Saved. The invoice is still owed."
            run={(reason) => decide(payment.id, "reject", reason)}
          >
            The invoice stays owed, and the payment can be recorded again.
          </ReasonAction>
        ) : null}
        {recordable ? <RecordPaymentButton row={row} about={about} today={today} onSaved={() => setHistory(null)} /> : null}
        {voidable ? (
          <ReasonAction
            label="Void payment"
            about={about}
            title={`Void the payment of ${amount}?`}
            question="Why was this payment wrong?"
            done="Voided. The invoice is owed again."
            run={(reason) => decide(payment.id, "void", reason)}
          >
            The invoice is owed again and the record stays in the history. Use this for mistakes, not for refunds.
          </ReasonAction>
        ) : null}
        {payment ? (
          <button
            type="button"
            disabled={pending}
            aria-expanded={history !== null}
            aria-label={`${history ? "Hide payments" : "All payments"}: ${about}`}
            onClick={() => void toggleHistory()}
            className={outlineButton}
          >
            {history ? "Hide payments" : "All payments"}
          </button>
        ) : null}
        {children}
      </div>
      {history ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {history.map((item) => (
            <li key={item.id} className="grid gap-1 px-3 py-2">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{PAYMENT_STATUS_TEXT[item.status]}</span>
                <span className="tabular-nums">{formatMinor(item.amountMinor, item.currency)}</span>
              </div>
              <p className="break-words text-ink-muted">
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

function RecordPaymentButton({
  row,
  about,
  today,
  onSaved,
}: {
  row: FinanceInvoice;
  about: string;
  today: string;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [wrong, setWrong] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const owed = formatMinor(row.balanceCents, row.currency);

  function close() {
    setOpen(false);
    setWrong(undefined);
    setError(null);
  }

  async function record(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amountCents = parseMajorToMinor(String(data.get("amount") ?? ""));
    setError(null);
    if (amountCents !== row.balanceCents) {
      setWrong(
        `The amount has to be exactly ${owed}, which is what is owed. If less arrived, credit the difference first or ask the club for the rest.`,
      );
      form.querySelector<HTMLInputElement>("[name=amount]")?.focus();
      return;
    }
    setWrong(undefined);
    setPending(true);
    const result = await recordInvoicePaymentAction(row.id, { amountCents, ...readOfflinePayment(data) }).catch(
      (): PaymentResult => ({ ok: false }),
    );
    setPending(false);
    if (!result.ok) {
      setError(result.detail ?? "Could not save this payment");
      return;
    }
    close();
    onSaved();
    toast("Payment saved.");
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Record payment: ${about}`} className={outlineButton}>
        Record payment
      </button>
      {open ? (
        <Modal eyebrow={about} title="Record a payment that arrived" onClose={close}>
          <form onSubmit={record} className="mt-3 grid gap-3 text-sm">
            <p className="leading-6 text-ink-muted">
              {owed} is owed. Record it once the money has arrived. Larger payments wait for a second finance person before the invoice
              counts as paid.
            </p>
            <ProblemAlert detail={error} />
            <Field label={`Amount received (${row.currency})`} error={wrong}>
              {(control) => (
                <input
                  {...control}
                  name="amount"
                  inputMode="decimal"
                  required
                  autoFocus
                  autoComplete="off"
                  placeholder={(row.balanceCents / 100).toFixed(2)}
                  className={inputClass}
                />
              )}
            </Field>
            <OfflinePaymentFields today={today} dateLabel="Date it arrived" />
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={close} className={outlineButton}>
                Go back
              </button>
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Saving…" : "Save payment"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
