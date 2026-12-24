"use client";

import { useState } from "react";
import { InvoicePaymentPanel } from "@/components/saas/payments/invoice-payment-panel";
import type { CreditNote, FinanceInvoice } from "@/lib/api/types";
import { decideCreditNoteAction, requestCreditNoteAction, sendInvoiceAction } from "@/lib/saas/actions";
import { statusLabel } from "@/lib/saas/labels";
import { formatMinor, parseMajorToMinor } from "@/lib/saas/money";
import { dayText } from "@/lib/saas/payment-text";

/** Null while recording and taking payments is switched off. */
export type PaymentsView = { manualOn: boolean; today: string } | null;

const DELIVERY_TEXT: Record<FinanceInvoice["deliveryStatus"], string | null> = {
  NOT_NEEDED: null,
  PENDING: "Waiting to be sent to the payment provider",
  SENDING: "Being sent to the payment provider",
  SYNCED: "Sent to the payment provider",
  FAILED: "Not accepted by the payment provider",
};

export function FinanceInvoiceList({
  rows,
  creditsOn,
  payments,
}: {
  rows: FinanceInvoice[];
  creditsOn: boolean;
  payments: PaymentsView;
}) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <InvoiceRow key={row.id} row={row} creditsOn={creditsOn} payments={payments} />
      ))}
    </ul>
  );
}

function InvoiceRow({ row, creditsOn, payments }: { row: FinanceInvoice; creditsOn: boolean; payments: PaymentsView }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crediting, setCrediting] = useState(false);
  const left = row.totalCents - row.creditedCents;
  const delivery = DELIVERY_TEXT[row.deliveryStatus];
  const creditable = creditsOn && left > 0 && row.status !== "DRAFT" && row.status !== "VOID";

  async function send() {
    setPending(true);
    setError(null);
    const result = await sendInvoiceAction(row.id);
    setPending(false);
    if (!result.ok) setError(result.problem?.detail ?? "Could not send");
    else if (result.deliveryStatus !== "SYNCED") setError("It still did not go through. Try again later.");
  }

  async function request(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amountCents = parseMajorToMinor(String(data.get("amount") ?? ""));
    if (amountCents === null || amountCents <= 0) {
      setError("Enter an amount such as 25.00");
      return;
    }
    setPending(true);
    setError(null);
    const result = await requestCreditNoteAction(row.id, amountCents, String(data.get("reason") ?? ""));
    setPending(false);
    if (!result.ok) setError(Object.values(result.fieldErrors ?? {})[0] ?? result.problem?.detail ?? "Could not save");
    else setCrediting(false);
  }

  return (
    <li className="grid gap-2 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">
          {row.organizationName}
          {row.invoiceNumber ? ` · ${row.invoiceNumber}` : ""} · {row.periodStart} → {row.periodEnd}
        </span>
        <span className="tabular-nums font-semibold">{formatMinor(row.totalCents, row.currency)}</span>
      </div>
      <p className="text-ink-muted">
        <span className={row.status === "PAST_DUE" ? "font-semibold text-red-700" : "font-semibold text-ink"}>
          {statusLabel(row.status)}
        </span>
        {row.dueOn && (row.status === "ISSUED" || row.status === "PAST_DUE") ? ` · due ${dayText(row.dueOn)}` : ""}
        {row.creditedCents > 0 ? ` · ${formatMinor(row.creditedCents, row.currency)} credited` : ""}
        {row.creditedCents > 0 && row.balanceCents > 0 ? ` · ${formatMinor(row.balanceCents, row.currency)} left to pay` : ""}
        {delivery ? ` · ${delivery}` : ""}
        {row.deliveryStatus === "FAILED" && row.deliveryError ? ` (${row.deliveryError})` : ""}
      </p>
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {payments ? <InvoicePaymentPanel row={row} manualOn={payments.manualOn} today={payments.today} /> : null}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {row.deliveryStatus === "FAILED" || row.deliveryStatus === "PENDING" ? (
          <button
            type="button"
            disabled={pending}
            onClick={send}
            className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
          >
            {pending ? "Sending…" : "Send again"}
          </button>
        ) : null}
        {creditable ? (
          <button
            type="button"
            aria-expanded={crediting}
            onClick={() => setCrediting((value) => !value)}
            className="min-h-11 rounded-full border border-line px-4 font-medium"
          >
            Credit this invoice
          </button>
        ) : null}
      </div>
      {crediting && creditable ? (
        <form onSubmit={request} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
          <label className="font-medium">
            Amount ({row.currency}, at most {formatMinor(left, row.currency)})
            <input name="amount" inputMode="decimal" required className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
          </label>
          <label className="font-medium sm:col-span-2">
            Reason (the club sees this once approved)
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={500}
              className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
          >
            {pending ? "Saving…" : "Ask for approval"}
          </button>
        </form>
      ) : null}
    </li>
  );
}

const CREDIT_STATUS: Record<CreditNote["status"], string> = {
  REQUESTED: "Waiting for approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export function CreditNoteList({ rows }: { rows: CreditNote[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <li key={row.id} className="grid gap-2 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium">
              {row.organizationName} · {CREDIT_STATUS[row.status]}
            </span>
            <span className="tabular-nums font-semibold">{formatMinor(row.amountCents, row.currency)}</span>
          </div>
          <p className="text-ink-muted">{row.reason}</p>
          <p className="text-xs text-ink-muted">
            Asked for {new Date(row.requestedAt).toLocaleDateString("en-US")}
            {row.requestedByMe ? " by you" : ""}
            {row.decisionNote ? ` · note: ${row.decisionNote}` : ""}
          </p>
          {row.status === "REQUESTED" ? <CreditDecision row={row} /> : null}
        </li>
      ))}
    </ul>
  );
}

function CreditDecision({ row }: { row: CreditNote }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    setPending(true);
    setError(null);
    const result = await decideCreditNoteAction(row.id, decision, note.trim() || undefined);
    setPending(false);
    if (!result.ok) setError(result.problem?.detail ?? "Could not save the decision");
  }

  return (
    <div className="grid gap-2">
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {row.requestedByMe ? (
        <p className="text-xs text-ink-muted">Another finance person must approve a credit you asked for.</p>
      ) : null}
      {rejecting ? (
        <label className="grid gap-1 font-medium">
          Why is it rejected?
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            minLength={5}
            maxLength={500}
            className="min-h-11 rounded-xl border border-line px-3 font-normal"
          />
        </label>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!row.requestedByMe && !rejecting ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => decide("approve")}
            className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
          >
            Approve {formatMinor(row.amountCents, row.currency)}
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending || (rejecting && note.trim().length < 5)}
          onClick={() => (rejecting ? decide("reject") : setRejecting(true))}
          className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
        >
          {rejecting ? "Confirm" : row.requestedByMe ? "Withdraw" : "Reject"}
        </button>
      </div>
    </div>
  );
}
