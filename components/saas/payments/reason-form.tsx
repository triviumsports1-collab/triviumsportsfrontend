"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { PaymentResult } from "@/lib/saas/payment-actions";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/** Asks why before something is undone or closed. The reason is kept with the record. */
export function ReasonForm({
  label,
  help,
  submit,
  least = 5,
  most = 500,
  onSubmit,
  onDone,
  onCancel,
}: {
  label: string;
  help?: string;
  submit: string;
  /** Shortest and longest text the API takes. */
  least?: number;
  most?: number;
  onSubmit: (reason: string) => Promise<PaymentResult>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [short, setShort] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="grid gap-3 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
        setShort(reason.length < least);
        if (reason.length < least) {
          event.currentTarget.querySelector("input")?.focus();
          return;
        }
        setPending(true);
        setError(null);
        const result = await onSubmit(reason).catch((): PaymentResult => ({ ok: false }));
        setPending(false);
        if (result.ok) onDone();
        else setError(result.detail ?? "That did not go through. Try again.");
      }}
    >
      <ProblemAlert detail={error} />
      <Field label={label} hint={help} error={short ? `Write a few words, at least ${least} letters.` : undefined}>
        {(control) => <input {...control} name="reason" required maxLength={most} autoFocus autoComplete="off" className={inputClass} />}
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className={outlineButton}>
          Go back
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : submit}
        </button>
      </div>
    </form>
  );
}
