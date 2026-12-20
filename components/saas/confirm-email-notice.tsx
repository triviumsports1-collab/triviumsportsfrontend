"use client";

import { useState } from "react";
import { resendConfirmationAction, type AccountResult } from "@/lib/auth/account-actions";

/** A reminder only: nobody is locked out for not confirming. */
export function ConfirmEmailNotice({ email }: { email: string }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <section aria-label="Confirm your email" className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-ink">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1">
        <p className="min-w-0 break-words">
          Please confirm your email. The link goes to <span className="font-medium">{email}</span>.
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setMessage(null);
            const result = await resendConfirmationAction().catch((): AccountResult => ({ ok: false }));
            setPending(false);
            setMessage(
              result.ok ? "Sent. The link works for 24 hours." : (result.detail ?? "That did not go through. Try again."),
            );
          }}
          className="min-h-11 font-medium text-ink underline disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send the link again"}
        </button>
        <p role="status">{message}</p>
      </div>
    </section>
  );
}
