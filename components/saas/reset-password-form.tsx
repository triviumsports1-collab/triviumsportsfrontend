"use client";

import { useState } from "react";
import { resetPasswordAction, type AccountResult } from "@/lib/auth/account-actions";
import { useLinkToken } from "@/lib/auth/use-link-token";
import { routes } from "@/lib/site";
import { ProblemAlert } from "@/components/saas/problem-alert";

const button =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60";

export function ResetPasswordForm() {
  const token = useLinkToken();
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [goneToken, setGoneToken] = useState<string | null>(null);
  const [problem, setProblem] = useState<AccountResult | null>(null);

  if (done) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-ink">
          Your password was changed, and every device was signed out. Sign in with the new one.
        </p>
        <a href={routes.login} className={button}>
          Sign in
        </a>
      </div>
    );
  }
  if (token === undefined) {
    return <p className="text-sm text-ink-muted">Opening your link…</p>;
  }
  if (token === null || token === goneToken) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-ink">
          {token === null
            ? "This page needs the link from your email. Open the email again, or ask for a new link."
            : "This link has expired or was already used. Links work once, for one hour."}
        </p>
        <a href={routes.forgotPassword} className={button}>
          Send me a new link
        </a>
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
        const result = await resetPasswordAction(token, password).catch(
          (): AccountResult => ({ ok: false, detail: "That did not go through. Check your connection and try again." }),
        );
        setPending(false);
        if (result.ok) {
          setDone(true);
        } else if (result.linkGone) {
          setGoneToken(token);
        } else {
          setProblem(result);
        }
      }}
    >
      <ProblemAlert detail={problem?.fieldErrors?.password ? `The password ${problem.fieldErrors.password}.` : problem?.detail} />
      <div>
        <label htmlFor="new-password" className="block text-sm font-medium text-ink">
          New password
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="new-password"
            type={shown ? "text" : "password"}
            name="password"
            autoComplete="new-password"
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="new-password-help"
            className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-ink"
          />
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-label={shown ? "Hide password" : "Show password"}
            className="min-h-11 min-w-16 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink"
          >
            {shown ? "Hide" : "Show"}
          </button>
        </div>
        <p id="new-password-help" className="mt-1 text-sm text-ink-muted">
          At least 8 characters. Changing it signs you out on every device.
        </p>
      </div>
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
