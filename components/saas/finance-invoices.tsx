"use client";

import { useState } from "react";
import { ConfirmAction, outcomeOf, ReasonAction } from "@/components/saas/decide";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { Modal } from "@/components/saas/modal";
import { InvoicePaymentPanel } from "@/components/saas/payments/invoice-payment-panel";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { RecordHistory } from "@/components/saas/record-history";
import { StatusBadge } from "@/components/saas/status-badge";
import { useToast } from "@/components/saas/toast";
import type { CreditNote, FinanceInvoice } from "@/lib/api/types";
import { decideCreditNoteAction, requestCreditNoteAction, sendInvoiceAction, type ActionResult } from "@/lib/saas/actions";
import { byText, lastOf, type HistoryByRecord } from "@/lib/saas/finance-history";
import { together } from "@/lib/saas/finance-lists";
import { formatMinor, parseMajorToMinor } from "@/lib/saas/money";
import { dayText, momentText } from "@/lib/saas/payment-text";
import { decisionBadge, statusBadge } from "@/lib/saas/status";
import { formatDateRange } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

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
  history,
}: {
  rows: FinanceInvoice[];
  creditsOn: boolean;
  payments: PaymentsView;
  history: HistoryByRecord;
}) {
  return (
    <ul aria-label="Club invoices" className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <InvoiceRow
          key={row.id}
          row={row}
          creditsOn={creditsOn}
          payments={payments}
          history={together(history[row.id], row.payment ? history[row.payment.id] : undefined)}
        />
      ))}
    </ul>
  );
}

function InvoiceRow({
  row,
  creditsOn,
  payments,
  history,
}: {
  row: FinanceInvoice;
  creditsOn: boolean;
  payments: PaymentsView;
  history: HistoryByRecord[string];
}) {
  const left = row.totalCents - row.creditedCents;
  const delivery = DELIVERY_TEXT[row.deliveryStatus];
  const creditable = creditsOn && left > 0 && row.status !== "DRAFT" && row.status !== "VOID";
  const days = formatDateRange(row.periodStart, row.periodEnd);
  const about = `${row.organizationName}, ${row.invoiceNumber ?? days}`;
  const owed = (row.status === "ISSUED" || row.status === "PAST_DUE") && row.balanceCents > 0;
  const more = (
    <>
      {row.deliveryStatus === "FAILED" || row.deliveryStatus === "PENDING" ? <SendButton id={row.id} about={about} /> : null}
      {creditable ? <CreditButton row={row} left={left} about={about} /> : null}
      <RecordHistory entries={history} />
    </>
  );
  return (
    <li className="grid gap-2 px-4 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {row.organizationName}
            <StatusBadge {...statusBadge(row.status)} />
          </p>
          <p className="text-ink-muted">
            {[row.invoiceNumber, `Hours of ${days}`, row.dueOn && owed ? `due ${dayText(row.dueOn)}` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="tabular-nums sm:text-right">
          <p className="font-semibold">{formatMinor(row.totalCents, row.currency)}</p>
          {row.creditedCents > 0 ? <p className="text-ink-muted">{formatMinor(row.creditedCents, row.currency)} credited</p> : null}
          {row.creditedCents > 0 && row.balanceCents > 0 ? (
            <p className="text-ink-muted">{formatMinor(row.balanceCents, row.currency)} left to pay</p>
          ) : null}
        </div>
      </div>
      {delivery ? (
        <p className={row.deliveryStatus === "FAILED" ? "text-red-700" : "text-ink-muted"}>
          {delivery}
          {row.deliveryStatus === "FAILED" && row.deliveryError ? `: ${row.deliveryError}` : ""}
        </p>
      ) : null}
      {payments ? (
        <InvoicePaymentPanel row={row} about={about} manualOn={payments.manualOn} today={payments.today}>
          {more}
        </InvoicePaymentPanel>
      ) : (
        <div className="flex flex-wrap items-start gap-2 empty:hidden">{more}</div>
      )}
    </li>
  );
}

/** Safe to press twice: the provider gets the same invoice, not a second one. */
function SendButton({ id, about }: { id: string; about: string }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setPending(true);
    setError(null);
    const result = await sendInvoiceAction(id).catch((): Awaited<ReturnType<typeof sendInvoiceAction>> => ({ ok: false }));
    setPending(false);
    if (!result.ok) setError(result.problem?.detail ?? "Could not send");
    else if (result.deliveryStatus !== "SYNCED") setError("It still did not go through. Try again later.");
    else toast("Invoice sent to the payment provider.");
  }

  return (
    <div className="grid gap-2">
      <ProblemAlert detail={error} />
      <button type="button" disabled={pending} aria-label={`Send again: ${about}`} onClick={() => void send()} className={primaryButton}>
        {pending ? "Sending…" : "Send again"}
      </button>
    </div>
  );
}

function CreditButton({ row, left, about }: { row: FinanceInvoice; left: number; about: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);

  function close() {
    setOpen(false);
    setProblem(NO_PROBLEM);
  }

  async function request(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amountCents = parseMajorToMinor(String(data.get("amount") ?? ""));
    if (amountCents === null || amountCents <= 0) {
      setProblem({ detail: null, fields: { amountCents: "Enter an amount such as 25.00" } });
      focusFirstError(form);
      return;
    }
    setPending(true);
    const result = await requestCreditNoteAction(row.id, amountCents, String(data.get("reason") ?? "")).catch(
      (): ActionResult => ({ ok: false }),
    );
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, ["amountCents", "reason"], "Could not save this credit"));
      focusFirstError(form);
      return;
    }
    close();
    toast("Credit asked for. Another finance person has to approve it.");
  }

  return (
    <>
      <button type="button" aria-label={`Credit this invoice: ${about}`} onClick={() => setOpen(true)} className={outlineButton}>
        Credit this invoice
      </button>
      {open ? (
        <Modal eyebrow={about} title="Ask for a credit" onClose={close}>
          <form onSubmit={request} className="mt-3 grid gap-3 text-sm">
            <p className="leading-6 text-ink-muted">
              It lowers what the club owes once another finance person approves it. It does not refund money or change coach pay.
            </p>
            <ProblemAlert detail={problem.detail} />
            <Field
              label={`Amount (${row.currency})`}
              hint={`At most ${formatMinor(left, row.currency)}`}
              error={problem.fields.amountCents}
            >
              {(control) => <input {...control} name="amount" inputMode="decimal" required autoFocus autoComplete="off" className={inputClass} />}
            </Field>
            <Field label="Reason" hint="At least 10 letters. The club sees it once the credit is approved." error={problem.fields.reason}>
              {(control) => <textarea {...control} name="reason" required minLength={10} maxLength={500} className={areaClass} />}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={close} className={outlineButton}>
                Go back
              </button>
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Saving…" : "Ask for approval"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}

export function CreditNoteList({ rows, history }: { rows: CreditNote[]; history: HistoryByRecord }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const amount = formatMinor(row.amountCents, row.currency);
        const about = `${row.organizationName}, ${amount}`;
        const asked = byText(lastOf(history[row.id], "CREDIT_NOTE_REQUEST"), row.requestedByMe);
        const decided = byText(lastOf(history[row.id], "CREDIT_NOTE_APPROVE", "CREDIT_NOTE_REJECT"));
        return (
          <li key={row.id} className="grid gap-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {row.organizationName}
                <StatusBadge {...decisionBadge(row.status)} />
              </span>
              <span className="font-semibold tabular-nums">{amount}</span>
            </div>
            <p className="break-words">{row.reason}</p>
            <p className="break-words text-ink-muted">
              Asked for {momentText(row.requestedAt)}
              {asked}
              {row.decidedAt ? ` · decided ${momentText(row.decidedAt)}${decided}` : ""}
              {row.decisionNote ? ` · note: ${row.decisionNote}` : ""}
            </p>
            {row.status === "REQUESTED" ? (
              <>
                {row.requestedByMe ? (
                  <p className="text-ink-muted">You asked for this credit, so another finance person has to approve it.</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {row.requestedByMe ? null : (
                    <ConfirmAction
                      label={`Approve ${amount}`}
                      about={row.organizationName}
                      title={`Approve a credit of ${amount}?`}
                      confirm="Approve credit"
                      done="Credit approved."
                      run={async () => outcomeOf(await decideCreditNoteAction(row.id, "approve"))}
                    >
                      <p>
                        {row.organizationName} owes {amount} less on this invoice, and sees the reason: “{row.reason}”
                      </p>
                      <p>It cannot be undone. It does not refund money or change coach pay.</p>
                    </ConfirmAction>
                  )}
                  <ReasonAction
                    label={row.requestedByMe ? "Withdraw" : "Reject"}
                    about={about}
                    title={row.requestedByMe ? "Withdraw this credit?" : "Reject this credit?"}
                    question="Why is it rejected?"
                    done="Saved. The invoice did not change."
                    run={async (note) => outcomeOf(await decideCreditNoteAction(row.id, "reject", note))}
                  >
                    The invoice stays as it is. The club does not see the request.
                  </ReasonAction>
                </div>
              </>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
