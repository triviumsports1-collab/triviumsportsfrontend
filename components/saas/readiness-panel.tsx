"use client";

import { useEffect, useState } from "react";
import type { GateOverride, ReadinessCheck, ReadinessReport, ReadinessStatus } from "@/lib/api/types";
import { validatePlacementAction } from "@/lib/saas/placement-actions";

const BADGE: Record<ReadinessStatus | "UNKNOWN", { text: string; className: string }> = {
  PASS: { text: "Ready", className: "border-brand/40 bg-brand/10 text-ink" },
  WARN: { text: "Check", className: "border-amber-300 bg-amber-50 text-amber-900" },
  UNKNOWN: { text: "Not recorded", className: "border-line bg-canvas text-ink-muted" },
  BLOCK: { text: "Blocked", className: "border-red-200 bg-red-50 text-red-800" },
};

/** Ready / Check / Blocked, for lists and pickers. */
export function ReadinessBadge({ status, title }: { status: ReadinessStatus | "UNKNOWN"; title?: string }) {
  const badge = BADGE[status];
  return (
    <span
      title={title}
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${badge.className}`}
    >
      {badge.text}
    </span>
  );
}

/** Reads the checks for a coach (and club, start date) whenever they change. Null until known, or when unavailable. */
export function useReadiness(coachUserId: string | null, organizationId?: string, startsOn?: string) {
  const key = coachUserId ? `${coachUserId}|${organizationId ?? ""}|${startsOn ?? ""}` : null;
  // The answer is kept with the inputs it is for, so "loading" is simply "no answer for these inputs yet".
  const [answer, setAnswer] = useState<{ key: string; report: ReadinessReport | null } | null>(null);
  useEffect(() => {
    if (!coachUserId || !key) return;
    let current = true;
    void validatePlacementAction(coachUserId, organizationId || undefined, startsOn || undefined).then((found) => {
      if (current) setAnswer({ key, report: found });
    });
    return () => {
      current = false;
    };
  }, [key, coachUserId, organizationId, startsOn]);
  const fresh = key !== null && answer?.key === key;
  return { report: fresh ? answer.report : null, loading: key !== null && !fresh };
}

function CheckRow({ check }: { check: ReadinessCheck }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-1.5">
      <span className="min-w-0 text-sm text-ink">
        {check.label}
        {check.detail ? <span className="block text-xs text-ink-muted">{check.detail}</span> : null}
        {check.result === "PASS" && check.expiresOn ? (
          <span className="block text-xs text-ink-muted">Valid until {check.expiresOn}</span>
        ) : null}
      </span>
      <ReadinessBadge status={check.result} />
    </li>
  );
}

/**
 * The readiness checks, and when one blocks, the override fields: a reason of 10 characters or more. Read them back
 * with {@link readGateOverride}. The account check can never be overridden.
 */
export function ReadinessPanel({ report, loading }: { report: ReadinessReport | null; loading?: boolean }) {
  if (loading && !report) {
    return <p className="text-sm text-ink-muted">Checking readiness…</p>;
  }
  if (!report) {
    return null;
  }
  const blocking = report.checks.filter((check) => check.result === "BLOCK");
  const fixed = blocking.some((check) => !check.overridable);
  return (
    <section aria-label="Readiness checks" className="rounded-2xl border border-line bg-canvas px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Readiness</p>
        <ReadinessBadge status={report.status} />
      </div>
      <ul className="mt-1 divide-y divide-line">
        {report.checks.map((check) => (
          <CheckRow key={check.check} check={check} />
        ))}
      </ul>
      {blocking.length > 0 && fixed ? (
        <p className="mt-2 text-sm text-red-800">This coach cannot be placed until the account is fixed.</p>
      ) : null}
      {blocking.length > 0 && !fixed ? (
        <div className="mt-2 grid gap-2 border-t border-line pt-2">
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="overrideConfirm" required />
            Place anyway: override {blocking.map((check) => check.label.toLowerCase()).join(", ")}
          </label>
          <label className="block text-sm font-medium text-ink">
            Reason for the override
            <textarea
              name="overrideReason"
              required
              minLength={10}
              maxLength={512}
              rows={2}
              className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
            />
            <span className="mt-1 block text-xs text-ink-muted">
              Kept on the audit log and the placement timeline. Super admins are emailed.
            </span>
          </label>
        </div>
      ) : null}
    </section>
  );
}

/** The override the panel's fields describe, or nothing when no check blocks. */
export function readGateOverride(data: FormData, report: ReadinessReport | null): GateOverride | undefined {
  if (!report || report.blocking.length === 0 || data.get("overrideConfirm") !== "on") return undefined;
  const reason = String(data.get("overrideReason") ?? "").trim();
  return reason ? { checks: report.blocking, reason } : undefined;
}
