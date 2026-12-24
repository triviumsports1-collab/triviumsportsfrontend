"use client";

import { useEffect, useId, useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { readRate } from "@/components/saas/placement-terms-fields";
import { RateQuotePanel, useRateQuote } from "@/components/saas/rate-quote-panel";
import { ReadinessPanel, readGateOverride, useReadiness } from "@/components/saas/readiness-panel";
import type { Organization } from "@/lib/api/types";
import { assignPlacementAction } from "@/lib/saas/actions";
import { initials } from "@/lib/saas/ats-stages";

const fieldClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink";
const labelClass = "block text-sm font-medium text-ink";

/** A hired applicant, or a coach from the directory who has no application here. */
export type PlacementCandidate = {
  id: string;
  applicantUserId: string | null;
  displayName: string | null;
  jobId?: string;
  jobTitle?: string;
  organizationId?: string | null;
  organizationName?: string;
};

export function AssignPlacementDialog({
  open,
  candidate,
  organizations,
  onClose,
  onAssigned,
}: {
  open: boolean;
  candidate: PlacementCandidate | null;
  organizations: Organization[];
  onClose: () => void;
  /** Called after a placement is made, or sent to Finance (after the person has read that). */
  onAssigned: () => void;
}) {
  const titleId = useId();
  const [step, setStep] = useState<1 | 2>(1);
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [organizationId, setOrganizationId] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  // Start afresh each time it opens, or opens for someone else.
  const opening = open ? (candidate?.id ?? "") : null;
  const [shownFor, setShownFor] = useState(opening);
  if (shownFor !== opening) {
    setShownFor(opening);
    if (opening !== null) {
      setStep(1);
      setPending(false);
      setDetail(null);
      setFields({});
      setOrganizationId(candidate?.organizationId ?? "");
      setStartsOn("");
      setSent(null);
    }
  }
  // Readiness for the chosen club, shown with the terms (Trivium staff only; nothing otherwise).
  const readiness = useReadiness(
    open && step === 2 ? (candidate?.applicantUserId ?? null) : null,
    organizationId,
    startsOn,
  );
  const rates = useRateQuote(open && step === 2 ? (candidate?.applicantUserId ?? null) : null, organizationId, startsOn);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !candidate) {
    return null;
  }

  const ready = Boolean(candidate.applicantUserId);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = candidate;
    if (!target?.applicantUserId) {
      setDetail("This applicant needs a coach account before a club assignment.");
      return;
    }
    if (step === 1) {
      setStep(2);
      return;
    }
    const data = new FormData(event.currentTarget);
    const bill = readRate(data, "billUsd");
    const pay = readRate(data, "payUsd");
    const rateReason = String(data.get("rateReason") ?? "").trim();
    const cards = rates.quote?.enabled !== false;
    if (cards && (bill !== undefined || pay !== undefined) && rateReason.length < 3) {
      setDetail("Say why other rates are needed, so Finance can decide.");
      return;
    }
    setPending(true);
    const result = await assignPlacementAction({
      organizationId: String(data.get("organizationId") ?? ""),
      coachUserId: target.applicantUserId,
      jobId: target.jobId || undefined,
      billCentsPerHour: bill,
      payCentsPerHour: pay,
      rateReason: cards ? rateReason || undefined : undefined,
      startsOn: String(data.get("startsOn") ?? ""),
      override: readGateOverride(data, readiness.report),
    });
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Could not assign this coach to a club.");
      setFields(result.fieldErrors ?? {});
      return;
    }
    if (result.waitingForRates) {
      setSent("Sent to Finance. The placement is made once they approve the rates; the coach and club are told then.");
    } else if (result.ratesRequested) {
      setSent("Placed at the rate card rates. The other rates go to Finance, and apply once they approve them.");
    } else {
      onAssigned();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-3 sm:items-center" role="presentation">
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close assignment" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-lg rounded-3xl border border-line bg-white p-5 shadow-2xl sm:p-6"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-deep">Post-hire</p>
        <h2 id={titleId} className="mt-1 text-xl font-semibold tracking-tight text-ink">
          Assign to a club
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Placement rates and start date stay on the operations record. They are not shown on public tennis pages.
        </p>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-canvas px-3 py-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand text-sm font-semibold text-ink">
            {initials(candidate.displayName)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{candidate.displayName || "Candidate"}</p>
            <p className="truncate text-xs text-ink-muted">
              {candidate.jobTitle
                ? `${candidate.jobTitle} · ${candidate.organizationName || "Club to confirm"}`
                : "Coach account"}
            </p>
          </div>
        </div>
        <ol className="mt-4 flex gap-2 text-xs font-medium" aria-label="Assignment steps">
          <li className={`rounded-full px-3 py-1 ${step === 1 ? "bg-brand text-ink" : "bg-canvas text-ink-muted"}`}>
            1 · Club
          </li>
          <li className={`rounded-full px-3 py-1 ${step === 2 ? "bg-brand text-ink" : "bg-canvas text-ink-muted"}`}>
            2 · Terms
          </li>
        </ol>
        {sent ? (
          <div className="mt-4 grid gap-3">
            <p role="status" className="rounded-xl border border-line bg-canvas px-3 py-3 text-sm text-ink">
              {sent}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onAssigned}
                className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-3">
          <ProblemAlert detail={detail} fieldErrors={fields} />
          {!ready ? (
            <p className="rounded-xl border border-line bg-canvas px-3 py-3 text-sm text-ink-muted">
              Guest applicant — invite this person as a coach first. You can assign a club once they have accepted.
            </p>
          ) : null}
          <label className={labelClass} hidden={step !== 1}>
            Club or employer
            <select
              name="organizationId"
              required
              value={organizationId}
              onChange={(event) => setOrganizationId(event.target.value)}
              className={fieldClass}
              disabled={!ready}
            >
              <option value="">Select a club</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </label>
          <div className={step === 2 ? "grid gap-3 sm:grid-cols-2" : "hidden"} aria-hidden={step !== 2}>
            <label className={`${labelClass} sm:col-span-2`}>
              Start date
              <input
                name="startsOn"
                type="date"
                required={step === 2}
                value={startsOn}
                onChange={(event) => setStartsOn(event.target.value)}
                className={fieldClass}
              />
            </label>
          </div>
          {step === 2 ? <RateQuotePanel quote={rates.quote} loading={rates.loading} /> : null}
          {step === 2 ? <ReadinessPanel report={readiness.report} loading={readiness.loading} /> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {step === 2 ? (
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium"
                onClick={() => setStep(1)}
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium"
                onClick={onClose}
              >
                Not now
              </button>
            )}
            <button
              type="submit"
              disabled={pending || !ready}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
            >
              {pending ? "Saving…" : step === 1 ? "Continue" : "Create assignment"}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
