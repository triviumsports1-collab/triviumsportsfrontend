"use client";

import { useState } from "react";
import { stubCheckoutAction, type StubOutcome } from "@/lib/saas/payment-actions";

const OPEN: { outcome: StubOutcome; label: string }[] = [
  { outcome: "pay", label: "Pay by card" },
  { outcome: "bank", label: "Pay from a bank account" },
  { outcome: "expire", label: "Close without paying" },
];
const PROCESSING: { outcome: StubOutcome; label: string }[] = [
  { outcome: "bank-confirms", label: "Bank confirms the payment" },
  { outcome: "bank-refuses", label: "Bank refuses the payment" },
];

/** What the payment provider would do, on a developer's machine. */
export function StubCheckoutButtons({
  session,
  organizationId,
  invoiceId,
  processing,
}: {
  session: string;
  organizationId: string;
  invoiceId: string;
  processing: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid max-w-sm gap-3">
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {(processing ? PROCESSING : OPEN).map((choice, index) => (
        <button
          key={choice.outcome}
          type="button"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError(null);
            // On success the action itself moves to the invoices page.
            const result = await stubCheckoutAction({ session, organizationId, invoiceId }, choice.outcome);
            setPending(false);
            if (result && !result.ok) setError(result.detail ?? "That did not go through. Try again.");
          }}
          className={`min-h-12 rounded-full px-6 font-semibold text-ink disabled:opacity-60 ${
            index === 0 ? "bg-brand" : "border border-line bg-white"
          }`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
