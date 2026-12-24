"use client";

import { useEffect, useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import {
  acceptInvitationAction,
  lookupInvitationAction,
  type AccountResult,
  type InvitationLookup,
  type LinkGoneReason,
} from "@/lib/auth/account-actions";
import { useLinkToken } from "@/lib/auth/use-link-token";
import { routes } from "@/lib/site";

const button =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-ink disabled:opacity-60";
const input = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-ink";
const box = "rounded-xl border border-line bg-white px-4 py-3 text-ink";
const FAILED: AccountResult = { ok: false, detail: "That did not go through. Check your connection and try again." };

// Anything else is our own team. The page does not say which role, because it needs no sign-in.
const AS: Record<string, string> = {
  ADMIN: "an administrator",
  STAFF: "a staff member",
  BILLING: "a billing contact",
  COACH: "a coach",
};

type Loaded = { token: string; result: AccountResult & { invitation?: InvitationLookup } };

const GONE: Record<LinkGoneReason | "UNKNOWN", string> = {
  EXPIRED: "This invitation link has expired. Ask your admin to send you a new link.",
  USED: "This invitation link was already used. If it was you, sign in. If not, ask your admin to send you a new link.",
  REVOKED: "This invitation was cancelled. Ask your admin to send you a new link if you still need access.",
  INVALID: "This invitation link is not valid. Check that you opened the whole link, or ask your admin to send you a new link.",
  UNKNOWN: "This invitation has expired, was cancelled or was already used. Ask your admin to send you a new link.",
};

async function signOut() {
  await fetch("/api/session/logout", { method: "POST" }).catch(() => undefined);
  window.location.reload();
}

export function AcceptInvitationForm() {
  const token = useLinkToken();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [pending, setPending] = useState(false);
  const [doneAs, setDoneAs] = useState<string | null>(null);
  const [problem, setProblem] = useState<AccountResult | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    let current = true;
    lookupInvitationAction(token)
      .catch(() => FAILED)
      .then((result) => {
        if (current) {
          setLoaded({ token, result });
        }
      });
    return () => {
      current = false;
    };
  }, [token, attempt]);

  const team = doneAs !== null && !(doneAs in AS);

  if (doneAs !== null) {
    return (
      <div className="space-y-4">
        <p role="status" className={box}>
          {team
            ? "You are all set. Sign in with your email and password, with your phone at hand: you set up two-step sign-in first."
            : "You are all set. Sign in with your email and password."}
        </p>
        <a href={routes.login} className={button}>
          Sign in
        </a>
      </div>
    );
  }
  // Only show what belongs to the link that is open now.
  const result = loaded && loaded.token === token ? loaded.result : null;
  if (token === undefined || (token && !result)) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        Opening your invitation…
      </p>
    );
  }
  if (token === null || result?.linkGone) {
    return (
      <div className="space-y-4">
        <p role="alert" className={box}>
          {token === null
            ? "This page needs the whole invitation link. Open the link again, or ask your admin to send you a new one."
            : GONE[result?.reason ?? "UNKNOWN"]}
        </p>
        <p className="text-sm text-ink-muted">Already accepted it?</p>
        <a href={routes.login} className={button}>
          Sign in
        </a>
      </div>
    );
  }
  const invitation = result?.invitation;
  if (!invitation) {
    return (
      <div className="space-y-4">
        <ProblemAlert detail={result?.detail ?? FAILED.detail} />
        <button
          type="button"
          className={button}
          onClick={() => {
            setLoaded(null);
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  if (invitation.signedInAsSomeoneElse) {
    return (
      <div className="space-y-4">
        <p role="alert" className={`${box} break-words`}>
          You are signed in with a different account from the one this invitation is for ({invitation.maskedEmail}).
          Sign out, then open the link again. If this invitation is not meant for you, ask your admin to send a new
          link to the right address.
        </p>
        <button type="button" className={button} onClick={() => void signOut()}>
          Sign out and continue
        </button>
      </div>
    );
  }

  const coach = invitation.access === "COACH";
  const minLength = invitation.access in AS ? 8 : 12;
  const existing = invitation.existingAccount;
  return (
    <form
      method="post"
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setPending(true);
        setProblem(null);
        const answer = await acceptInvitationAction({
          token,
          password,
          ...(coach ? { name: String(data.get("name") ?? "").trim(), adult: data.get("adult") === "on" } : {}),
        }).catch(() => FAILED);
        setPending(false);
        if (answer.ok) {
          setDoneAs(invitation.access);
        } else if (answer.linkGone) {
          setLoaded({ token, result: answer });
        } else {
          setProblem(answer);
        }
      }}
    >
      <p className={`${box} break-words`}>
        {invitation.organizationName ? (
          <>
            <strong className="font-semibold">{invitation.organizationName}</strong> invited you to join as{" "}
            {AS[invitation.access]}.
          </>
        ) : coach ? (
          <>You are invited to join Trivium Sports as a coach.</>
        ) : (
          <>You are invited to join the Trivium Sports team.</>
        )}
        <span className="mt-1 block text-sm text-ink-muted">For {invitation.maskedEmail}</span>
      </p>
      <ProblemAlert detail={problem?.fieldErrors?.password ? `The password ${problem.fieldErrors.password}.` : problem?.detail} />
      {coach ? (
        <div>
          <label htmlFor="invite-name" className="block text-sm font-medium text-ink">
            Your full name
          </label>
          <input
            id="invite-name"
            name="name"
            required
            maxLength={128}
            autoComplete="name"
            defaultValue={invitation.name ?? ""}
            className={`mt-1 ${input}`}
          />
        </div>
      ) : null}
      <div>
        <label htmlFor="invite-password" className="block text-sm font-medium text-ink">
          {existing ? "Your password" : "Choose a password"}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="invite-password"
            type={shown ? "text" : "password"}
            name="password"
            autoComplete={existing ? "current-password" : "new-password"}
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={minLength}
            maxLength={72}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="invite-password-help"
            className={input}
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
        <p id="invite-password-help" className="mt-1 text-sm text-ink-muted">
          {existing ? "You already have an account. Enter the password you sign in with." : `At least ${minLength} characters.`}
        </p>
        {existing ? (
          <a href={routes.forgotPassword} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-ink underline decoration-brand underline-offset-4">
            Forgot your password?
          </a>
        ) : null}
      </div>
      {coach ? (
        <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
          <input type="checkbox" name="adult" required className="size-5 shrink-0 accent-brand-deep" />I am 18 or older
        </label>
      ) : null}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Saving…" : "Accept invitation"}
      </button>
    </form>
  );
}
