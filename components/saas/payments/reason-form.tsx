"use client";

import { useId, useState } from "react";
import type { PaymentResult } from "@/lib/saas/payment-actions";

/** Asks why before something is undone or closed. The reason is kept with the record. */
export function ReasonForm({
  label,
  help,
  submit,
  onSubmit,
  onDone,
  onCancel,
}: {
  label: string;
  help?: string;
  submit: string;
  onSubmit: (reason: string) => Promise<PaymentResult>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid max-w-md gap-2 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
        if (reason.length < 5) {
          setError("Write a few words, at least 5 letters.");
          return;
        }
        setPending(true);
        setError(null);
        const result = await onSubmit(reason);
        setPending(false);
        if (result.ok) onDone();
        else setError(result.detail ?? "That did not go through. Try again.");
      }}
    >
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        name="reason"
        required
        minLength={5}
        maxLength={500}
        autoFocus
        aria-describedby={help ? `${id}-help` : undefined}
        className="min-h-11 rounded-xl border border-line px-3"
      />
      {help ? (
        <p id={`${id}-help`} className="text-xs text-ink-muted">
          {help}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
        >
          {pending ? "Saving…" : submit}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-full border border-line px-4 font-medium">
          Cancel
        </button>
      </div>
    </form>
  );
}
