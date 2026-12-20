"use client";

import { useState } from "react";
import { forgotPasswordAction, type AccountResult } from "@/lib/auth/account-actions";
import { routes } from "@/lib/site";
import { ProblemAlert } from "@/components/saas/problem-alert";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<AccountResult | null>(null);

  if (sent) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-ink">
          If that address has an account, we have sent a link.
        </p>
        <p className="text-sm text-ink-muted">
          It works once, for one hour. If nothing arrives in a few minutes, check your spam folder and the spelling of
          your address.
        </p>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button type="button" onClick={() => setSent(false)} className="min-h-11 font-medium text-ink underline">
            Try another address
          </button>
          <a href={routes.login} className="inline-flex min-h-11 items-center font-medium text-ink underline">
            Back to sign in
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setProblem(null);
        const result = await forgotPasswordAction(email.trim()).catch(
          (): AccountResult => ({ ok: false, detail: "That did not go through. Check your connection and try again." }),
        );
        setPending(false);
        if (result.ok) {
          setSent(true);
        } else {
          setProblem(result);
        }
      }}
    >
      <p className="text-sm text-ink-muted">Enter your sign-in email and we will send you a link to set a new password.</p>
      <ProblemAlert detail={problem?.fieldErrors?.email ? "Enter a valid email address." : problem?.detail} />
      <label className="block text-sm font-medium text-ink">
        Email
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={255}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send the link"}
      </button>
      <a href={routes.login} className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline">
        Back to sign in
      </a>
    </form>
  );
}
