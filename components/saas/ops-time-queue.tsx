"use client";

import { useState } from "react";
import { AiDraftPanel } from "@/components/saas/ai-draft-panel";
import { FlagBadges } from "@/components/saas/flag-badges";
import {
  loadVerificationChecksAction,
  opsApproveOnBehalfAction,
  opsCloseClockAction,
  opsResolveDisputeAction,
} from "@/lib/saas/actions";
import type { TimeException, VerificationCheckResult } from "@/lib/api/types";

const KIND_TEXT: Record<TimeException["kind"], string> = {
  DISPUTED: "Disputed by the coach",
  OVERDUE: "Waiting too long for the club",
  FLAGGED: "Submitted with flags",
  OPEN_CLOCK: "Clock left running",
};

const CHECK_TEXT: Record<VerificationCheckResult["kind"], string> = {
  SCHEDULE: "Schedule",
  LOCATION_IN: "Location at clock in",
  LOCATION_OUT: "Location at clock out",
  QR_IN: "QR at clock in",
  DEVICE_TIME: "Time from the phone",
};

function since(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );
}

/** The ops exception queue. Every decision needs a written reason; nothing is decided automatically. */
export function OpsTimeQueue({
  items,
  canDecide,
  aiDrafts,
}: {
  items: TimeException[];
  canDecide: boolean;
  aiDrafts: boolean;
}) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {items.map((item) => (
        <li key={`${item.kind}-${item.timesheetId ?? item.clockSessionId}`} className="grid gap-2 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">
              {item.coachDisplayName ?? `Coach ${item.coachUserId.slice(0, 8)}`}
              <span className="font-normal text-ink-muted"> · {item.organizationName ?? "Club"}</span>
            </p>
            <p className="text-sm text-ink-muted">
              {KIND_TEXT[item.kind]} · since {since(item.since)}
            </p>
          </div>
          <FlagBadges flags={item.flags} />
          {canDecide ? <ItemActions item={item} /> : null}
          {aiDrafts && item.timesheetId ? (
            <AiDraftPanel
              target={{
                timesheetId: item.timesheetId,
                kind: item.kind === "DISPUTED" ? "DISPUTE_REPLY" : "ENTRY_SUMMARY",
              }}
              label={item.kind === "DISPUTED" ? "Draft a reply" : "Draft an explanation"}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function ItemActions({ item }: { item: TimeException }) {
  const [mode, setMode] = useState<"none" | "decide" | "checks">("none");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [checks, setChecks] = useState<VerificationCheckResult[] | null>(null);

  if (done) return <p role="status" className="text-sm">{done}</p>;

  async function showChecks() {
    if (!item.timesheetId) return;
    setMode("checks");
    const result = await loadVerificationChecksAction(item.timesheetId);
    if (!result.ok) setError(result.problem?.detail ?? "Could not load checks");
    else setChecks(result.checks ?? []);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason") ?? "").trim();
    setPending(true);
    setError(null);
    let result;
    if (item.kind === "OPEN_CLOCK" && item.clockSessionId) {
      const local = String(data.get("endedAt") ?? "");
      result = await opsCloseClockAction({
        sessionId: item.clockSessionId,
        endedAt: new Date(local).toISOString(),
        reason,
      });
    } else if (item.kind === "DISPUTED" && item.timesheetId) {
      result = await opsResolveDisputeAction({
        timesheetId: item.timesheetId,
        outcome: data.get("outcome") === "UPHOLD" ? "UPHOLD" : "APPROVE",
        reason,
        version: item.version ?? undefined,
      });
    } else if (item.timesheetId) {
      result = await opsApproveOnBehalfAction({
        timesheetId: item.timesheetId,
        reason,
        evidence: String(data.get("evidence") ?? "").trim(),
        version: item.version ?? undefined,
        acknowledgeFlags: data.get("acknowledge") === "on",
      });
    }
    setPending(false);
    if (!result || !result.ok) {
      setError(result?.problem?.detail ?? "Could not save");
      return;
    }
    setDone("Saved. The people involved are notified.");
  }

  return (
    <div className="grid gap-2">
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode(mode === "decide" ? "none" : "decide")}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
        >
          {item.kind === "OPEN_CLOCK" ? "Close clock" : item.kind === "DISPUTED" ? "Resolve" : "Approve on behalf"}
        </button>
        {item.timesheetId ? (
          <button
            type="button"
            onClick={showChecks}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
          >
            Verification details
          </button>
        ) : null}
      </div>
      {mode === "checks" && checks ? (
        checks.length === 0 ? (
          <p className="text-sm text-ink-muted">No checks were recorded for this entry.</p>
        ) : (
          <ul className="grid gap-1 text-sm">
            {checks.map((check) => (
              <li key={check.id}>
                {CHECK_TEXT[check.kind]}: {check.result.toLowerCase()}
                {check.distanceM !== null ? ` · ${check.distanceM} m from venue` : ""}
                {check.accuracyM !== null ? ` (reading accurate to ${check.accuracyM} m)` : ""}
                {check.detailCode ? ` · ${check.detailCode.replaceAll("_", " ").toLowerCase()}` : ""}
              </li>
            ))}
          </ul>
        )
      ) : null}
      {mode === "decide" ? (
        <form onSubmit={submit} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-2">
          {item.kind === "OPEN_CLOCK" ? (
            <label className="text-sm font-medium">
              Actual end time (your local time)
              <input name="endedAt" type="datetime-local" required className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
            </label>
          ) : null}
          {item.kind === "DISPUTED" ? (
            <fieldset className="grid gap-1 text-sm sm:col-span-2">
              <legend className="font-medium">Outcome</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="outcome" value="APPROVE" defaultChecked /> Approve the hours
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="outcome" value="UPHOLD" /> Uphold the club&apos;s decision
              </label>
            </fieldset>
          ) : null}
          {item.kind === "OVERDUE" || item.kind === "FLAGGED" ? (
            <label className="text-sm font-medium sm:col-span-2">
              Evidence relied on (shown to the club)
              <input
                name="evidence"
                required
                minLength={5}
                maxLength={500}
                placeholder="e.g. Club director confirmed by phone on 3 March"
                className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
              />
            </label>
          ) : null}
          <label className="text-sm font-medium sm:col-span-2">
            Reason (recorded and shared)
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={512}
              className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          {(item.kind === "OVERDUE" || item.kind === "FLAGGED") && item.flags.length > 0 ? (
            <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="acknowledge" required className="size-5" /> I have checked the flags on this
              entry
            </label>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-full bg-ink px-4 text-sm font-semibold text-white disabled:opacity-60 sm:justify-self-start"
          >
            {pending ? "Saving…" : "Confirm"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
