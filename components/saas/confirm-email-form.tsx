"use client";

import { useState } from "react";
import { confirmEmailAction, type AccountResult } from "@/lib/auth/account-actions";
import { useLinkToken } from "@/lib/auth/use-link-token";
import { routes } from "@/lib/site";
import { ProblemAlert } from "@/components/saas/problem-alert";

const button =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60";

/** Waits for a press: some mail systems open every link in an email before the person does. */
export function ConfirmEmailForm() {
  const token = useLinkToken();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [goneToken, setGoneToken] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  if (done) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-ink">
          Thank you. Your email is confirmed.
        </p>
        <a href={routes.dashboard} className={button}>
          Continue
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
            ? "This page needs the link from your email. Open the email again."
            : "This link has expired or was already used. If you have confirmed already, there is nothing more to do."}
        </p>
        <p className="text-sm text-ink-muted">
          Need a new one? Sign in and press “Send the link again” at the top of the page.
        </p>
        <a href={routes.dashboard} className={button}>
          Sign in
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
        setDetail(null);
        const result = await confirmEmailAction(token).catch(
          (): AccountResult => ({ ok: false, detail: "That did not go through. Check your connection and try again." }),
        );
        setPending(false);
        if (result.ok) {
          setDone(true);
        } else if (result.linkGone) {
          setGoneToken(token);
        } else {
          setDetail(result.detail ?? "That did not go through. Try again.");
        }
      }}
    >
      <p className="text-sm text-ink-muted">Press the button to confirm that this email address is yours.</p>
      <ProblemAlert detail={detail} />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Confirming…" : "Confirm my email"}
      </button>
    </form>
  );
}
