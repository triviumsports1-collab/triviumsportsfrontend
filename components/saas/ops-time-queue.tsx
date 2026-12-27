"use client";

import { useState } from "react";
import { AiDraftPanel } from "@/components/saas/ai-draft-panel";
import { FlagBadges } from "@/components/saas/flag-badges";
import { ReviewThread } from "@/components/saas/review-thread";
import {
  loadVerificationChecksAction,
  opsApproveOnBehalfAction,
  opsCloseClockAction,
  opsReopenTimesheetAction,
  opsResolveDisputeAction,
  opsSendBackAction,
  opsTakeBackAction,
} from "@/lib/saas/actions";
import { StatusBadge } from "@/components/saas/status-badge";
import { useToast } from "@/components/saas/toast";
import type { QueryCategory, TimeException, VerificationCheckResult } from "@/lib/api/types";
import { answeredSide } from "@/lib/saas/ops-hours";
import { QUERY_CATEGORIES } from "@/lib/saas/review-thread";
import type { Tone } from "@/lib/saas/status";
import { describeHours, formatInZone } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const KIND_TEXT: Record<TimeException["kind"], string> = {
  DISPUTED: "Disputed by the coach",
  OVERDUE: "Waiting too long for the club",
  FLAGGED: "Submitted with flags",
  OPEN_CLOCK: "Clock left running",
  WAITING: "Waiting for the club",
  AWAITING_ANSWER: "Waiting for the club's answer",
  APPROVED: "Approved",
};

const KIND_TONE: Record<TimeException["kind"], Tone> = {
  DISPUTED: "problem",
  OVERDUE: "waiting",
  FLAGGED: "waiting",
  OPEN_CLOCK: "waiting",
  WAITING: "active",
  AWAITING_ANSWER: "active",
  APPROVED: "good",
};

const DECIDE_TEXT: Record<TimeException["kind"], string> = {
  DISPUTED: "Resolve",
  OVERDUE: "Approve on behalf",
  FLAGGED: "Approve on behalf",
  OPEN_CLOCK: "Close clock",
  WAITING: "Approve on behalf",
  AWAITING_ANSWER: "Take back",
  APPROVED: "Reopen",
};

/** Submitted entries: Trivium may approve them for the club or ask about them. */
function isSubmitted(item: TimeException): boolean {
  return item.kind === "OVERDUE" || item.kind === "FLAGGED" || item.kind === "WAITING";
}

/** Who has the item, and why it is here. */
function kindText(item: TimeException): string {
  if (item.kind === "AWAITING_ANSWER" && item.entry?.turn === "COACH") return "The club asked the coach";
  if (isSubmitted(item) && item.entry?.turn === "TRIVIUM") return "Waiting for Trivium";
  return KIND_TEXT[item.kind];
}

function AnsweredBadge({ item }: { item: TimeException }) {
  const side = answeredSide(item);
  return side ? <StatusBadge label={side === "CLUB" ? "Answered by club" : "Answered by coach"} tone="waiting" /> : null;
}

const CHECK_TEXT: Record<VerificationCheckResult["kind"], string> = {
  SCHEDULE: "Schedule",
  LOCATION_IN: "Location at clock in",
  LOCATION_OUT: "Location at clock out",
  QR_IN: "QR at clock in",
  DEVICE_TIME: "Time from the phone",
};

/** "since Dec 24, 9:00 AM CST": in the venue's time zone when the entry has one. */
function since(item: TimeException): string {
  if (!item.since) return "";
  return `${item.kind === "APPROVED" ? "" : "since "}${formatInZone(item.since, item.entry?.timeZone ?? "UTC")}`;
}

/** The ops time queue. Every decision needs a written reason; nothing is decided automatically. */
export function OpsTimeQueue({
  items,
  canDecide,
  aiDrafts,
  queries = false,
}: {
  items: TimeException[];
  canDecide: boolean;
  queries?: boolean;
  aiDrafts: boolean;
}) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {items.map((item) => (
        <li key={`${item.kind}-${item.timesheetId ?? item.clockSessionId}`} className="grid gap-2 px-4 py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-medium">
              {item.coachDisplayName ?? "Coach without a profile name"}
              <span className="font-normal text-ink-muted"> · {item.organizationName ?? "Club"}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
              <AnsweredBadge item={item} />
              <StatusBadge label={kindText(item)} tone={KIND_TONE[item.kind]} />
              {since(item)}
            </p>
          </div>
          {item.entry ? <p className="text-sm">{describeHours(item.entry)}</p> : null}
          {item.entry?.notes ? <p className="text-sm text-ink-muted">Notes: {item.entry.notes}</p> : null}
          {item.entry?.disputeReason ? (
            <p className="text-sm text-ink-muted">Coach disputes: {item.entry.disputeReason}</p>
          ) : null}
          {item.entry?.reviewNote ? (
            <p className="text-sm text-ink-muted">Trivium&apos;s note: {item.entry.reviewNote}</p>
          ) : null}
          <FlagBadges flags={item.flags} />
          <ReviewThread thread={item.entry?.reviewThread} viewer="OPS" />
          {canDecide ? <ItemActions item={item} queries={queries} /> : null}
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

function ItemActions({ item, queries }: { item: TimeException; queries: boolean }) {
  const toast = useToast();
  const [mode, setMode] = useState<"none" | "decide" | "sendBack" | "checks">("none");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Saved: the entry moves to its new place once the list is loaded again. */
  const [done, setDone] = useState(false);
  const [checks, setChecks] = useState<VerificationCheckResult[] | null>(null);

  if (done) return null;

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
    let saved = "Saved. The people involved are notified.";
    if (mode === "sendBack" && item.timesheetId) {
      result = await opsSendBackAction({
        timesheetId: item.timesheetId,
        reason,
        category: (String(data.get("category") ?? "") || undefined) as QueryCategory | undefined,
        version: item.version ?? undefined,
      });
      saved = "Sent back.";
    } else if (item.kind === "APPROVED" && item.timesheetId) {
      result = await opsReopenTimesheetAction({ timesheetId: item.timesheetId, reason, version: item.version ?? undefined });
      saved = "Reopened. The entry is waiting for review again.";
    } else if (item.kind === "AWAITING_ANSWER" && item.timesheetId) {
      result = await opsTakeBackAction({ timesheetId: item.timesheetId, reason, version: item.version ?? undefined });
      saved = "Taken back. The entry is under Needs attention for you to decide.";
    } else if (item.kind === "OPEN_CLOCK" && item.clockSessionId) {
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
    setDone(true);
    toast(saved);
  }

  return (
    <div className="grid gap-2">
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={mode === "decide"}
          onClick={() => setMode(mode === "decide" ? "none" : "decide")}
          className={outlineButton}
        >
          {DECIDE_TEXT[item.kind]}
        </button>
        {isSubmitted(item) ? (
          <button
            type="button"
            aria-expanded={mode === "sendBack"}
            onClick={() => setMode(mode === "sendBack" ? "none" : "sendBack")}
            className={outlineButton}
          >
            Send back
          </button>
        ) : null}
        {item.timesheetId ? (
          <button
            type="button"
            onClick={showChecks}
            className={outlineButton}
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
      {mode === "sendBack" ? (
        <form key="sendBack" onSubmit={submit} className="grid gap-2 rounded-xl border border-line p-3">
          {queries ? (
            <label className="text-sm font-medium">
              What is the question about?
              <select
                name="category"
                required
                defaultValue=""
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
              >
                <option value="">Choose…</option>
                {QUERY_CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="text-sm font-medium">
            {queries ? "Your question (the club answers it, and can ask the coach first; both can see it)" : "Reason (the coach and the club see this)"}
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={512}
              className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className={`${primaryButton} justify-self-start`}
          >
            {pending ? "Saving…" : "Send back"}
          </button>
        </form>
      ) : null}
      {mode === "decide" ? (
        <form key="decide" onSubmit={submit} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-2">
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
                <input type="radio" name="outcome" value="UPHOLD" /> {item.entry?.triviumAsks
                  ? "Do not approve yet. The question goes back to the club"
                  : "Uphold the club's decision"}
              </label>
            </fieldset>
          ) : null}
          {item.kind === "AWAITING_ANSWER" ? (
            <p className="text-sm text-ink-muted sm:col-span-2">
              Your question is closed without an answer and the entry comes back to Trivium. Then you can approve it or
              send it back again.
            </p>
          ) : null}
          {item.kind === "APPROVED" ? (
            <p className="text-sm text-ink-muted sm:col-span-2">
              The entry goes back to waiting for review and its earning is reversed. Hours in a locked pay period need a
              pay correction instead.
            </p>
          ) : null}
          {isSubmitted(item) ? (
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
            {item.kind === "APPROVED"
              ? "Reason (recorded)"
              : item.kind === "AWAITING_ANSWER"
                ? "Reason (the club and the coach see this)"
                : "Reason (recorded and shared)"}
            <textarea
              name="reason"
              required
              minLength={10}
              maxLength={512}
              className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          {isSubmitted(item) && item.flags.length > 0 ? (
            <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="acknowledge" required className="size-5" /> I have checked the flags on this
              entry
            </label>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className={`${primaryButton} justify-self-start`}
          >
            {pending ? "Saving…" : DECIDE_TEXT[item.kind]}
          </button>
        </form>
      ) : null}
    </div>
  );
}
