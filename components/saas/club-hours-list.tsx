"use client";

import { useState } from "react";
import { AnswerTriviumForm, ClubReplyForm } from "@/components/saas/club-reply-form";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { FlagBadges } from "@/components/saas/flag-badges";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { ReviewThread } from "@/components/saas/review-thread";
import { StatusBadge } from "@/components/saas/status-badge";
import { TimesheetReview } from "@/components/saas/timesheet-review";
import { useToast } from "@/components/saas/toast";
import type { Timesheet } from "@/lib/api/types";
import { bulkApproveTimesheetsAction } from "@/lib/saas/actions";
import { bulkApprovable, clubDecides, clubHoursBadge, describeSelection, isAnswered, isFlagged } from "@/lib/saas/club-hours";
import { personLabel } from "@/lib/saas/labels";
import { needsClubReply, waitsForCoach } from "@/lib/saas/review-thread";
import { describeHours } from "@/lib/saas/time-format";
import { primaryButton } from "@/lib/ui-classes";

const coachLabel = (row: Timesheet) => personLabel(row.coachDisplayName, null, "Coach without a profile name");

/**
 * Club review list: approve or send back one by one, or approve several at once. Flagged and answered entries are
 * approved one at a time, after the reviewer has read them.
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
  const toast = useToast();
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const together = rows.filter(bulkApprovable);
  // Entries that were approved or changed meanwhile drop out by themselves.
  const selected = together.filter((row) => ticked.has(row.id));
  const alone = rows.filter((row) => clubDecides(row) && !bulkApprovable(row));
  const flagged = alone.filter(isFlagged).length;
  const answered = alone.filter((row) => isAnswered(row) && !isFlagged(row)).length;
  const bulk = together.length > 1;

  function toggle(id: string) {
    setTicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function approveSelected() {
    setErrors([]);
    const result = await bulkApproveTimesheetsAction(
      organizationId,
      selected.map((row) => ({ id: row.id, version: row.version })),
    );
    if (!result.ok) return <ProblemAlert detail={result.problem?.detail ?? "Could not approve the selected entries"} />;
    setTicked(new Set());
    setConfirming(false);
    setErrors(result.errors ?? []);
    if (result.approved) toast(`${result.approved} approved.`);
    return null;
  }

  return (
    <div className="grid gap-3">
      {bulk ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-line bg-white px-4 py-3">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
            <input
              type="checkbox"
              className="size-5"
              checked={selected.length === together.length}
              onChange={() => setTicked(selected.length === together.length ? new Set() : new Set(together.map((row) => row.id)))}
            />
            Select all without flags on this page ({together.length})
          </label>
          <button type="button" disabled={selected.length === 0} onClick={() => setConfirming(true)} className={primaryButton}>
            Approve selected ({selected.length})
          </button>
          {flagged + answered > 0 ? (
            <p className="w-full text-sm text-ink-muted">
              {[flagged > 0 ? `${flagged} flagged` : null, answered > 0 ? `${answered} answered` : null].filter(Boolean).join(" and ")}{" "}
              {flagged + answered === 1 ? "entry is" : "entries are"} not included. Read and approve{" "}
              {flagged + answered === 1 ? "it" : "them"} one at a time below.
            </p>
          ) : null}
        </div>
      ) : null}
      {errors.length > 0 ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p className="font-semibold">
            {errors.length} {errors.length === 1 ? "entry was" : "entries were"} not approved:
          </p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((error, index) => (
              <li key={`${index}-${error}`}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul aria-label="Hours" className="divide-y divide-line rounded-2xl border border-line bg-white">
        {rows.map((row) => {
          const place = [row.locationId ? venueNames[row.locationId] : null, row.placementId ? null : "No placement linked"]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-4">
              <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
                {bulk && bulkApprovable(row) ? (
                  <label className="-m-3 flex size-11 shrink-0 items-center justify-center">
                    <span className="sr-only">
                      Select {coachLabel(row)}, {describeHours(row)}
                    </span>
                    <input type="checkbox" checked={ticked.has(row.id)} onChange={() => toggle(row.id)} className="size-5" />
                  </label>
                ) : null}
                <div className="grid min-w-0 gap-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {coachLabel(row)}
                    <StatusBadge {...clubHoursBadge(row)} />
                  </p>
                  <p className="text-sm">{describeHours(row)}</p>
                  {place ? <p className="text-sm text-ink-muted">{place}</p> : null}
                  <FlagBadges flags={row.flags} />
                  {row.reviewMode === "ON_BEHALF" && row.reviewNote ? (
                    <p className="text-sm text-ink-muted">
                      {row.status === "REJECTED" ? "Trivium's decision" : "Approved by Trivium on your behalf"}: {row.reviewNote}
                    </p>
                  ) : null}
                  {row.status === "DISPUTED" && row.disputeReason ? (
                    <p className="text-sm text-ink-muted">Coach disputes: {row.disputeReason}</p>
                  ) : null}
                  {row.notes ? <p className="break-words text-sm text-ink-muted">Note: {row.notes}</p> : null}
                </div>
              </div>
              {clubDecides(row) ? <TimesheetReview timesheet={row} about={coachLabel(row)} queries={queries} /> : null}
              <ReviewThread thread={row.reviewThread} viewer="CLUB" />
              {needsClubReply(row) ? <ClubReplyForm key={row.version} timesheet={row} /> : null}
              {waitsForCoach(row) ? (
                <details className="w-full text-sm">
                  <summary className="min-h-11 cursor-pointer py-2 font-medium">Answer Trivium without waiting</summary>
                  <AnswerTriviumForm key={row.version} timesheet={row} />
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
      {confirming ? (
        <ConfirmDialog
          eyebrow="Hours"
          title={`Approve ${selected.length} ${selected.length === 1 ? "entry" : "entries"}?`}
          confirm={`Approve ${selected.length}`}
          ready={selected.length > 0}
          run={approveSelected}
          onClose={() => setConfirming(false)}
        >
          <p>This approves {describeSelection(selected)}. Approved hours go on your club&apos;s next invoice.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
