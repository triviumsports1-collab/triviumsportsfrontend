"use client";

import { useState } from "react";
import { OfflinePaymentFields, readOfflinePayment } from "@/components/saas/payments/offline-payment-fields";
import type { PayoutLine } from "@/lib/api/types";
import { recordPayoutAction } from "@/lib/saas/actions";

type Mode = "mark-paid" | "mark-failed" | "mark-returned" | "void";

/** Records the outcome of one payment made outside the system. */
export function PayoutLineActions({
  batchId,
  line,
  today,
  manualOn,
  onlineOn,
}: {
  batchId: string;
  line: PayoutLine;
  today: string;
  /** Payments are recorded with a method, and mistakes can be voided. */
  manualOn: boolean;
  /** Test provider only, until counsel has cleared online coach pay. */
  onlineOn: boolean;
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [text, setText] = useState("");
  const [paidOn, setPaidOn] = useState(today);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = `payout-${line.id}`;
  const canPay = line.status === "PENDING";
  const payable = canPay && line.amountMinor > 0;
  const canReturn = line.status === "PAID" && line.amountMinor > 0;
  if (!canPay && !canReturn) return null;

  function open(next: Mode) {
    setMode(next);
    setText("");
    setError(null);
  }

  async function payOnline() {
    setPending(true);
    setError(null);
    const result = await recordPayoutAction({ batchId, lineId: line.id, outcome: "pay-online" });
    setPending(false);
    if (!result.ok) setError(result.problem?.detail ?? "The payment did not go through. Try again.");
  }

  if (!mode) {
    return (
      <div className="flex flex-wrap gap-2">
        {error ? (
          <p role="alert" className="w-full text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {payable && onlineOn ? (
          <button
            type="button"
            disabled={pending}
            onClick={payOnline}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
          >
            {pending ? "Paying…" : line.onlineUnderWay ? "Check online payment (test)" : "Pay online (test)"}
          </button>
        ) : null}
        {canPay && line.onlineUnderWay ? null : canPay ? (
          <>
            <button
              type="button"
              onClick={() => open("mark-paid")}
              className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink"
            >
              Record payment
            </button>
            <button
              type="button"
              onClick={() => open("mark-failed")}
              className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
            >
              Payment failed
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => open("mark-returned")}
              className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
            >
              Payment came back
            </button>
            {manualOn && line.channel !== "ONLINE" ? (
              <button
                type="button"
                onClick={() => open("void")}
                className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
              >
                Recorded by mistake
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  }

  const paying = mode === "mark-paid";
  const withMethod = paying && manualOn && line.amountMinor > 0;
  return (
    <form
      className="grid max-w-md gap-2 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        const typed = withMethod ? readOfflinePayment(new FormData(event.currentTarget)) : null;
        setPending(true);
        setError(null);
        const result = await recordPayoutAction(
          typed
            ? {
                batchId,
                lineId: line.id,
                outcome: "mark-paid",
                externalReference: typed.reference || undefined,
                paidOn: typed.paidOn,
                method: typed.method,
                note: typed.note || undefined,
              }
            : mode === "mark-paid"
              ? { batchId, lineId: line.id, outcome: "mark-paid", externalReference: text.trim(), paidOn }
              : { batchId, lineId: line.id, outcome: mode, reason: text.trim() },
        );
        setPending(false);
        if (!result.ok) {
          setError(result.fieldErrors?.externalReference ?? result.problem?.detail ?? "Could not save this");
          return;
        }
        setMode(null);
      }}
    >
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {withMethod ? (
        <OfflinePaymentFields today={today} dateLabel="Paid on" />
      ) : (
        <>
          <label htmlFor={inputId} className="font-medium">
            {paying ? "Payment reference" : "What happened?"}
          </label>
          <input
            id={inputId}
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
            required
            minLength={paying ? 3 : 5}
            maxLength={paying ? 120 : 1024}
            aria-describedby={paying ? `${inputId}-help` : undefined}
            className="min-h-11 rounded-xl border border-line px-3"
          />
          {paying ? (
            <>
              <p id={`${inputId}-help`} className="text-xs text-ink-muted">
                The check number or transfer ID. Never enter a bank account number.
              </p>
              <label htmlFor={`${inputId}-date`} className="font-medium">
                Paid on
              </label>
              <input
                id={`${inputId}-date`}
                type="date"
                value={paidOn}
                max={today}
                required
                onChange={(event) => setPaidOn(event.currentTarget.value)}
                className="min-h-11 rounded-xl border border-line px-3"
              />
            </>
          ) : (
            <p className="text-xs text-ink-muted">
              {mode === "void" ? "Use this when nothing was sent. We tell the coach. " : ""}The amount is still owed and goes
              into the next run for this period.
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setMode(null)}
          className="min-h-11 rounded-full border border-line px-4 font-medium"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
