"use client";

import { useState } from "react";
import { payInvoiceAction } from "@/lib/saas/payment-actions";

/** Opens the payment page. The amount shown is for reading only; the API works out what is owed. */
export function PayOnlineButton({ invoiceId, label, about }: { invoiceId: string; label: string; about: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setPending(true);
    setError(null);
    const result = await payInvoiceAction(invoiceId).catch(() => ({ ok: false, url: undefined, detail: undefined }));
    if (result.ok && result.url) {
      // Stays disabled while the browser leaves the page.
      window.location.assign(result.url);
      return;
    }
    setPending(false);
    setError(result.detail ?? "The payment page did not open. Nothing was charged. Try again.");
  }

  return (
    <div className="grid gap-2">
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={pay}
        aria-label={`${label}: ${about}`}
        className="min-h-12 w-full rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60 sm:w-auto sm:justify-self-start"
      >
        {pending ? "Opening the payment page…" : label}
      </button>
    </div>
  );
}
