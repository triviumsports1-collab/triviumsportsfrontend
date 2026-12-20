"use client";

import { useState } from "react";
import type { PayoutLine } from "@/lib/api/types";
import { recordPayoutAction } from "@/lib/saas/actions";

type Mode = "mark-paid" | "mark-failed" | "mark-returned";

/** Records the outcome of one payment made outside the system. */
export function PayoutLineActions({ batchId, line, today }: { batchId: string; line: PayoutLine; today: string }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [text, setText] = useState("");
  const [paidOn, setPaidOn] = useState(today);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = `payout-${line.id}`;
  const canPay = line.status === "PENDING";
  const canReturn = line.status === "PAID" && line.amountMinor > 0;
  if (!canPay && !canReturn) return null;

  function open(next: Mode) {
    setMode(next);
    setText("");
    setError(null);
  }

  if (!mode) {
    return (
      <div className="flex flex-wrap gap-2">
        {canPay ? (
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
          <button
            type="button"
            onClick={() => open("mark-returned")}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
          >
            Payment came back
          </button>
        )}
      </div>
    );
  }

  const paying = mode === "mark-paid";
  return (
    <form
      className="grid max-w-md gap-2 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await recordPayoutAction(
          paying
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
        <p className="text-xs text-ink-muted">The amount is still owed and goes into the next run for this period.</p>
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
