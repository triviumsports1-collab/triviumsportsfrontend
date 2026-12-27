import type { Timesheet } from "@/lib/api/types";
import { coachAnswered, needsClubReply, waitsForCoach } from "@/lib/saas/review-thread";
import type { Badge } from "@/lib/saas/status";
import { formatDuration } from "@/lib/saas/time-format";

/** What clubs read about their coaches' hours, and which entries they can act on. */

const HOURS: Record<Timesheet["status"], Badge> = {
  DRAFT: { label: "Draft, with the coach", tone: "quiet" },
  SUBMITTED: { label: "Waiting for approval", tone: "waiting" },
  APPROVED: { label: "Approved", tone: "good" },
  REJECTED: { label: "Sent back to the coach", tone: "active" },
  LOCKED: { label: "Approved and invoiced", tone: "good" },
  DISPUTED: { label: "Disputed, with Trivium", tone: "waiting" },
  WITHDRAWN: { label: "Withdrawn", tone: "quiet" },
};

export function hoursStatusLabel(status: Timesheet["status"]): string {
  return HOURS[status].label;
}

export function isFlagged(row: Timesheet): boolean {
  return (row.flags?.length ?? 0) > 0;
}

/** Resubmitted with an answer: read it before approving, so never part of a bulk approval. */
export function isAnswered(row: Timesheet): boolean {
  return row.status === "SUBMITTED" && (row.reviewThread ?? []).some((event) => event.kind === "REPLY" && event.side !== "TRIVIUM");
}

/** Trivium looks at the entry next: the club answered, or Trivium took its question back. */
export function withTrivium(row: Timesheet): boolean {
  return row.turn === "TRIVIUM";
}

/** The club can approve it or send it back now. */
export function clubDecides(row: Timesheet): boolean {
  return row.status === "SUBMITTED" && row.triviumAsks !== true && !withTrivium(row);
}

/** May be approved together with others: nothing on it has to be read first. */
export function bulkApprovable(row: Timesheet): boolean {
  return clubDecides(row) && !isFlagged(row) && !isAnswered(row);
}

export function clubHoursBadge(row: Timesheet): Badge {
  if (needsClubReply(row)) {
    return coachAnswered(row)
      ? { label: "The coach answered you", tone: "waiting" }
      : { label: "Needs your reply", tone: "problem" };
  }
  if (waitsForCoach(row)) return { label: "Waiting for the coach's answer", tone: "active" };
  if (withTrivium(row)) {
    return row.reviewThread?.at(-1)?.side === "CLUB"
      ? { label: "You answered, waiting for Trivium", tone: "active" }
      : { label: "With Trivium", tone: "active" };
  }
  if (isAnswered(row)) return { label: "Answered, waiting for approval", tone: "waiting" };
  return HOURS[row.status] ?? { label: row.status, tone: "active" };
}

/** "3 entries, 7 h 30 min in total, from 2 coaches": exactly what a bulk approval covers. */
export function describeSelection(rows: readonly Timesheet[]): string {
  const minutes = rows.reduce((sum, row) => sum + row.minutesWorked, 0);
  const coaches = new Set(rows.map((row) => row.coachUserId)).size;
  return `${rows.length} ${rows.length === 1 ? "entry" : "entries"}, ${formatDuration(minutes)} in total, from ${coaches} ${coaches === 1 ? "coach" : "coaches"}`;
}
