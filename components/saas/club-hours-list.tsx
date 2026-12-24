"use client";

import { useState } from "react";
import { AnswerTriviumForm, ClubReplyForm } from "@/components/saas/club-reply-form";
import { FlagBadges } from "@/components/saas/flag-badges";
import { ReviewThread } from "@/components/saas/review-thread";
import { TimesheetReview } from "@/components/saas/timesheet-review";
import { bulkApproveTimesheetsAction } from "@/lib/saas/actions";
import type { Timesheet } from "@/lib/api/types";
import { describeHours } from "@/lib/saas/time-format";
import { statusLabel } from "@/lib/saas/labels";
import { coachAnswered, needsClubReply, waitsForCoach } from "@/lib/saas/review-thread";

function coachLabel(row: Timesheet): string {
  return row.coachDisplayName?.trim() || "Coach without a profile name";
}

function isFlagged(row: Timesheet): boolean {
  return (row.flags?.length ?? 0) > 0;
}

/** Resubmitted with an answer: read it before approving, so never part of a bulk approval. */
function isAnswered(row: Timesheet): boolean {
  return row.status === "SUBMITTED" && (row.reviewThread ?? []).some((event) => event.kind === "REPLY" && event.side !== "TRIVIUM");
}

/** Trivium looks at the entry next: the club answered, or Trivium took its question back. */
function withTrivium(row: Timesheet): boolean {
  return row.turn === "TRIVIUM";
}

function statusText(row: Timesheet): string {
  if (needsClubReply(row)) return coachAnswered(row) ? "The coach answered you" : "Sent back by Trivium";
  if (waitsForCoach(row)) return "Waiting for the coach's answer";
  if (withTrivium(row)) {
    return row.reviewThread?.at(-1)?.side === "CLUB" ? "Your club answered, waiting for Trivium" : "With Trivium";
  }
  return isAnswered(row) ? "Answered, waiting for approval" : statusLabel(row.status);
}

/**
 * Club review list: per-row approve / send back, plus approve-selected for submitted rows.
 * Flagged rows are approved one at a time, after the reviewer confirms they checked the flags.
 */
export function ClubHoursList({
  organizationId,
  rows,
  venueNames,
  queries = false,
}: {
  organizationId: string;
  rows: Timesheet[];
  venueNames: Record<string, string>;
  queries?: boolean;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const submitted = rows.filter((row) => row.status === "SUBMITTED" && !isFlagged(row) && !isAnswered(row) && !withTrivium(row));
  const answeredWaiting = rows.filter((row) => isAnswered(row) && !isFlagged(row) && !withTrivium(row)).length;
  const flaggedWaiting = rows.filter((row) => row.status === "SUBMITTED" && isFlagged(row) && !withTrivium(row)).length;
  const allSelected = submitted.length > 0 && submitted.every((row) => selected.has(row.id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function approveSelected() {
    const items = submitted
      .filter((row) => selected.has(row.id))
      .map((row) => ({ id: row.id, version: row.version }));
    if (items.length === 0) return;
    setPending(true);
    setMessage(null);
    setErrors([]);
    const result = await bulkApproveTimesheetsAction(organizationId, items);
    setPending(false);
    if (!result.ok) {
      setErrors([result.problem?.detail ?? "Could not approve the selected entries"]);
      return;
    }
    setSelected(new Set());
    setMessage(
      `${result.approved ?? 0} approved${result.failed ? `, ${result.failed} not approved` : ""}.`,
    );
    setErrors(result.errors ?? []);
  }

  return (
    <div className="grid gap-3">
      {submitted.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() =>
                setSelected(allSelected ? new Set() : new Set(submitted.map((row) => row.id)))
              }
            />
            Select all submitted on this page
          </label>
          <button
            type="button"
            disabled={pending || selected.size === 0}
            onClick={approveSelected}
            className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
          >
            {pending ? "Approving…" : `Approve selected (${selected.size})`}
          </button>
          {answeredWaiting > 0 ? (
            <p className="w-full text-sm text-ink-muted">
              {answeredWaiting} answered {answeredWaiting === 1 ? "entry is" : "entries are"} not included. Read the answer,
              then approve below.
            </p>
          ) : null}
          {flaggedWaiting > 0 ? (
            <p className="w-full text-sm text-ink-muted">
              {flaggedWaiting} flagged {flaggedWaiting === 1 ? "entry is" : "entries are"} not included. Review
              {flaggedWaiting === 1 ? " it" : " them"} one at a time below.
            </p>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <p role="status" className="text-sm text-ink">
          {message}
        </p>
      ) : null}
      {errors.length > 0 ? (
        <ul role="alert" className="list-disc rounded-xl border border-red-200 bg-red-50 py-3 pl-8 pr-4 text-sm text-red-800">
          {errors.map((error, index) => (
            <li key={`${index}-${error}`}>{error}</li>
          ))}
        </ul>
      ) : null}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-start gap-3">
              {row.status === "SUBMITTED" && !isFlagged(row) && !isAnswered(row) && !withTrivium(row) && submitted.length > 1 ? (
                <input
                  type="checkbox"
                  aria-label={`Select hours for ${coachLabel(row)}`}
                  checked={selected.has(row.id)}
                  onChange={() => toggle(row.id)}
                  className="mt-1 size-5"
                />
              ) : null}
              <div>
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {coachLabel(row)}
                  {needsClubReply(row) ? (
                    <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-ink">Needs your reply</span>
                  ) : null}
                </p>
                <p className="text-sm">{describeHours(row)}</p>
                <p className="text-sm text-ink-muted">
                  {statusText(row)}
                  {row.locationId && venueNames[row.locationId] ? ` · ${venueNames[row.locationId]}` : ""}
                  {row.placementId ? "" : " · no placement linked"}
                </p>
                <FlagBadges flags={row.flags} />
                {row.reviewMode === "ON_BEHALF" && row.reviewNote ? (
                  <p className="text-sm text-ink-muted">
                    {row.status === "REJECTED" ? "Trivium's decision" : "Approved by Trivium on your behalf"}: {row.reviewNote}
                  </p>
                ) : null}
                {row.status === "DISPUTED" && row.disputeReason ? (
                  <p className="text-sm text-ink-muted">Coach disputes: {row.disputeReason}</p>
                ) : null}
                {row.notes ? <p className="text-sm text-ink-muted">{row.notes}</p> : null}
              </div>
            </div>
            {row.triviumAsks || withTrivium(row) ? null : <TimesheetReview timesheet={row} queries={queries} />}
            <ReviewThread thread={row.reviewThread} viewer="CLUB" />
            {needsClubReply(row) ? <ClubReplyForm key={row.version} timesheet={row} /> : null}
            {waitsForCoach(row) ? (
              <details className="w-full text-sm">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">Answer Trivium without waiting</summary>
                <AnswerTriviumForm key={row.version} timesheet={row} />
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
