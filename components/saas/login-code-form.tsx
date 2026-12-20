"use client";

import { useState } from "react";
import { parseProblem } from "@/lib/api/problem";
import { ProblemAlert } from "@/components/saas/problem-alert";

/** Second sign-in step, shown only to accounts that turned it on. */
export function LoginCodeForm({
  onSignedIn,
  onStartAgain,
}: {
  onSignedIn: (payload: unknown) => void;
  onStartAgain: (message: string | null) => void;
}) {
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setDetail(null);
    const response = await fetch("/api/session/mfa", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (response.ok) {
      onSignedIn(payload);
      return;
    }
    if (response.status === 401) {
      onStartAgain("Sign-in timed out. Enter your password again.");
      return;
    }
    setPending(false);
    setCode("");
    setDetail(parseProblem(payload)?.detail ?? "Sign-in failed");
  }

  return (
    <form onSubmit={onSubmit} method="post" data-testid="login-code-form" className="space-y-4">
      <ProblemAlert detail={detail} />
      <label className="block text-sm font-medium text-ink">
        {recovery ? "Recovery code" : "6-digit code"}
        <input
          key={recovery ? "recovery" : "app"}
          type="text"
          name="code"
          autoComplete="one-time-code"
          inputMode={recovery ? "text" : "numeric"}
          autoCapitalize={recovery ? "characters" : "none"}
          spellCheck={false}
          maxLength={32}
          required
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-describedby="login-code-help"
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 font-mono text-lg tracking-wider text-ink"
        />
      </label>
      <p id="login-code-help" className="text-sm text-ink-muted">
        {recovery
          ? "Enter one of the codes you saved when you set this up. Each works once."
          : "Open your authenticator app and enter the code for Trivium Sports."}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setRecovery((value) => !value);
            setCode("");
            setDetail(null);
          }}
          className="min-h-11 font-medium text-ink underline"
        >
          {recovery ? "Use your authenticator app" : "Use a recovery code"}
        </button>
        <button type="button" onClick={() => onStartAgain(null)} className="min-h-11 font-medium text-ink-muted underline">
          Start again
        </button>
      </div>
    </form>
  );
}
