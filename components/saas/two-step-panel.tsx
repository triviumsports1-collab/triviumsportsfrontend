"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { MfaSetup, MfaStatus } from "@/lib/api/types";
import {
  confirmMfaAction,
  replaceRecoveryCodesAction,
  startMfaSetupAction,
  turnOffMfaAction,
  type ActionResult,
} from "@/lib/saas/actions";

const input = "min-h-11 w-full rounded-xl border border-line bg-white px-3 text-ink";
const primary = "min-h-11 rounded-full bg-brand px-5 font-semibold text-ink disabled:opacity-60";
const secondary = "min-h-11 rounded-full border border-line px-5 font-medium text-ink disabled:opacity-60";

/** A person's own two-step sign-in: set up, replace recovery codes, turn off. */
export function TwoStepPanel({ status, homeHref }: { status: MfaStatus; homeHref: string }) {
  const router = useRouter();
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [asking, setAsking] = useState<"codes" | "off" | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run<T extends ActionResult>(work: Promise<T>): Promise<T | null> {
    setPending(true);
    setDetail(null);
    const result = await work;
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Something went wrong. Try again.");
      return null;
    }
    return result;
  }

  if (codes) {
    return <RecoveryCodes codes={codes} homeHref={homeHref} />;
  }

  if (setup) {
    return (
      <form
        className="grid max-w-md gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const code = String(new FormData(event.currentTarget).get("code") ?? "");
          const result = await run(confirmMfaAction(code));
          if (result?.recoveryCodes) {
            setSetup(null);
            setCodes(result.recoveryCodes);
          }
        }}
      >
        <ProblemAlert detail={detail} />
        <p className="font-medium text-ink">1. Scan this with your authenticator app</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL, not an optimisable asset */}
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.qrSvg)}`}
          alt="QR code for your authenticator app"
          width={208}
          height={208}
          className="h-52 w-52 rounded-lg border border-line bg-white"
        />
        <details className="text-sm text-ink-muted">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-ink">
            On this phone, or cannot scan?
          </summary>
          <p>Add an account in the app by hand and type this key:</p>
          <p data-testid="mfa-secret" className="mt-2 break-all rounded-lg bg-canvas p-3 font-mono text-ink">
            {setup.secret.match(/.{1,4}/g)?.join(" ")}
          </p>
        </details>
        <label className="grid gap-1 font-medium text-ink">
          2. Enter the 6-digit code it shows
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            className={`${input} font-mono text-lg tracking-wider`}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Checking…" : "Turn on"}
          </button>
          <button type="button" disabled={pending} onClick={() => setSetup(null)} className={secondary}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  if (!status.enabled) {
    return (
      <form
        className="grid max-w-md gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const password = String(new FormData(event.currentTarget).get("password") ?? "");
          const result = await run(startMfaSetupAction(password));
          if (result?.setup) setSetup(result.setup);
        }}
      >
        <ProblemAlert detail={detail} />
        <p className="text-ink-muted">
          You need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or
          1Password.
        </p>
        <label className="grid gap-1 font-medium text-ink">
          Confirm your password
          <input name="password" type="password" required autoComplete="current-password" className={input} />
        </label>
        <button type="submit" disabled={pending} className={`${primary} justify-self-start`}>
          {pending ? "Starting…" : "Set up two-step sign-in"}
        </button>
      </form>
    );
  }

  return (
    <div className="grid max-w-md gap-4">
      <p className="text-ink">
        <strong>On</strong>
        {status.enabledAt ? ` since ${status.enabledAt.slice(0, 10)}` : ""}. {status.recoveryCodesLeft} recovery{" "}
        {status.recoveryCodesLeft === 1 ? "code" : "codes"} left.
      </p>
      {status.recoveryCodesLeft <= 3 ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink">
          You are running low on recovery codes. Create new ones.
        </p>
      ) : null}
      {asking ? (
        <form
          className="grid gap-3 rounded-xl border border-line bg-white p-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const code = String(new FormData(event.currentTarget).get("code") ?? "");
            if (asking === "codes") {
              const result = await run(replaceRecoveryCodesAction(code));
              if (result?.recoveryCodes) setCodes(result.recoveryCodes);
            } else if (await run(turnOffMfaAction(code))) {
              router.push("/login");
            }
          }}
        >
          <ProblemAlert detail={detail} />
          <p className="text-sm text-ink">
            {asking === "codes"
              ? "Your old recovery codes will stop working."
              : "You will be signed out everywhere and can then set it up on another phone."}
          </p>
          <label className="grid gap-1 font-medium text-ink">
            Code from your app, or a recovery code
            <input name="code" required autoFocus autoComplete="one-time-code" maxLength={32} className={`${input} font-mono`} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "Checking…" : asking === "codes" ? "Create new codes" : "Turn off"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setAsking(null);
                setDetail(null);
              }}
              className={secondary}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAsking("codes")} className={secondary}>
            New recovery codes
          </button>
          <button type="button" onClick={() => setAsking("off")} className={secondary}>
            Turn off or change phone
          </button>
        </div>
      )}
    </div>
  );
}

function RecoveryCodes({ codes, homeHref }: { codes: string[]; homeHref: string }) {
  const [saved, setSaved] = useState(false);
  const text = `Trivium Sports recovery codes. Each works once.\n\n${codes.join("\n")}\n`;
  return (
    <div className="grid max-w-md gap-4">
      <p className="font-medium text-ink" role="status">
        Two-step sign-in is on. Save these recovery codes now.
      </p>
      <p className="text-sm text-ink-muted">
        They are the way in if you lose your phone, and they are not shown again. Keep them somewhere other than your
        phone, such as a password manager or a printed page in a safe place.
      </p>
      <ul data-testid="recovery-codes" className="grid gap-1 rounded-xl border border-line bg-white p-4 font-mono text-ink sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <a
        href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
        download="trivium-sports-recovery-codes.txt"
        className={`${secondary} inline-flex items-center justify-self-start`}
      >
        Download
      </a>
      <label className="flex min-h-11 items-center gap-3 text-ink">
        <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} className="h-5 w-5" />
        I have saved these codes
      </label>
      <button
        type="button"
        disabled={!saved}
        onClick={() => window.location.assign(homeHref)}
        className={`${primary} justify-self-start`}
      >
        Continue
      </button>
    </div>
  );
}
