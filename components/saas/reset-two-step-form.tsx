"use client";

import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { resetColleagueMfaAction } from "@/lib/saas/actions";
import { inputClass, outlineButton } from "@/lib/ui-classes";

/** Super admin: for a colleague who lost both their phone and their recovery codes. */
export function ResetTwoStepForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ detail?: string; fieldErrors?: Record<string, string> } | null>(null);

  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const email = String(data.get("email") ?? "").trim();
        setPending(true);
        setDone(null);
        setProblem(null);
        const result = await resetColleagueMfaAction({ email, reason: String(data.get("reason") ?? "").trim() });
        setPending(false);
        if (!result.ok) {
          setProblem({ detail: result.problem?.detail, fieldErrors: result.fieldErrors });
          return;
        }
        form.reset();
        setDone(email);
      }}
    >
      <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
      {done ? (
        <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink">
          Reset for {done}. They were signed out and emailed, and can set it up again after signing in.
        </p>
      ) : null}
      <p className="text-sm text-ink-muted">
        Check who is asking by phone or in person first, never by email alone. Until they set it up again, only their
        password protects the account.
      </p>
      <label className="block text-sm font-medium text-ink">
        Their sign-in email
        <input name="email" type="email" required autoComplete="off" className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-ink">
        Reason, and how you checked who they are
        <input name="reason" required minLength={5} maxLength={1024} className={inputClass} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className={`${outlineButton} justify-self-start`}
      >
        {pending ? "Resetting…" : "Reset their two-step sign-in"}
      </button>
    </form>
  );
}
