import type { Shift, Timesheet, VisaPathway, VisaSnapshot } from "@/lib/api/types";
import { coachAnswered, needsClubReply, needsCoachReply } from "@/lib/saas/review-thread";
import type { Badge } from "@/lib/saas/status";

/** What coaches read about their own hours, shifts and work authorization. */

const HOURS: Record<Timesheet["status"], Badge> = {
  DRAFT: { label: "Draft, not submitted", tone: "active" },
  SUBMITTED: { label: "Waiting for the club", tone: "waiting" },
  APPROVED: { label: "Approved", tone: "good" },
  REJECTED: { label: "Sent back", tone: "problem" },
  LOCKED: { label: "Approved and invoiced", tone: "good" },
  DISPUTED: { label: "Disputed, with Trivium", tone: "waiting" },
  WITHDRAWN: { label: "Withdrawn", tone: "quiet" },
};

export function coachHoursBadge(row: Timesheet): Badge {
  if (needsClubReply(row)) return { label: "With your club", tone: "waiting" };
  if (row.turn === "TRIVIUM") return { label: "Waiting for Trivium", tone: "waiting" };
  return HOURS[row.status] ?? { label: row.status, tone: "active" };
}

/** Trivium's question is with the club: the coach has nothing to do, but may dispute. */
export function coachHoursNote(row: Timesheet): string | null {
  if (!needsClubReply(row)) return null;
  return coachAnswered(row)
    ? "You answered. Your club sends it back to Trivium."
    : "Trivium asked your club about this entry. Nothing for you to do now.";
}

/** The API orders by day only; entries of one day follow their start time. */
export function newestFirst(rows: readonly Timesheet[]): Timesheet[] {
  const key = (row: Timesheet) => `${row.periodStart} ${row.startedAt ?? ""}`;
  return [...rows].sort((a, b) => key(b).localeCompare(key(a)));
}

export const HOURS_VIEWS = ["all", "drafts", "review", "sent-back", "approved"] as const;
export type HoursView = (typeof HOURS_VIEWS)[number];

export const HOURS_VIEW_LABEL: Record<HoursView, string> = {
  all: "All",
  drafts: "Drafts",
  review: "In review",
  "sent-back": "Sent back",
  approved: "Approved",
};

/** Which filter an entry belongs to besides "All". Withdrawn entries are only under "All". */
export function hoursView(row: Timesheet): HoursView | null {
  if (row.status === "DRAFT") return "drafts";
  if (row.status === "SUBMITTED" || row.status === "DISPUTED" || needsClubReply(row)) return "review";
  if (needsCoachReply(row)) return "sent-back";
  if (row.status === "APPROVED" || row.status === "LOCKED") return "approved";
  return null;
}

export function readHoursView(value: string | string[] | undefined): HoursView {
  return HOURS_VIEWS.find((view) => view === value) ?? "all";
}

/** Upcoming: not over yet, soonest first. Past: latest first. */
export function splitShifts(shifts: readonly Shift[], now: Date): { upcoming: Shift[]; past: Shift[] } {
  const over = (shift: Shift) => new Date(shift.endsAt).getTime() <= now.getTime();
  const byStart = [...shifts].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { upcoming: byStart.filter((shift) => !over(shift)), past: byStart.filter(over).reverse() };
}

export const PATHWAY_LABEL: Record<VisaPathway, string> = {
  F_1: "F-1 student",
  OPT: "OPT (work after study)",
  O_1: "O-1",
  P_1: "P-1 athlete",
};

/** The API sends its reminders at 90, 60, 30 and 7 days (VisaSchedulerService). */
const SOON_DAYS = 90;
const DAY_MS = 86_400_000;

export type ExpiryDate = { key: "status" | "ead" | "passport"; label: string; date: string | null; days: number | null };

/** The dates that run out, and how many days are left on `today` (YYYY-MM-DD). */
export function expiryDates(
  snapshot: Pick<VisaSnapshot, "statusExpiresOn" | "eadExpiresOn" | "passportExpiresOn"> | null,
  today: string): ExpiryDate[] {
  const entry = (key: ExpiryDate["key"], label: string, date: string | null | undefined): ExpiryDate => ({
    key,
    label,
    date: date ?? null,
    days: date ? Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS) : null,
  });
  return [
    entry("status", "Current status", snapshot?.statusExpiresOn),
    entry("ead", "Work permit card (EAD)", snapshot?.eadExpiresOn),
    entry("passport", "Passport", snapshot?.passportExpiresOn),
  ];
}

export function expiryBadge(days: number | null): Badge {
  if (days === null) return { label: "No date added", tone: "quiet" };
  if (days < 0) return { label: "Expired", tone: "problem" };
  if (days === 0) return { label: "Expires today", tone: "problem" };
  if (days <= SOON_DAYS) return { label: `Expires in ${days} ${days === 1 ? "day" : "days"}`, tone: "waiting" };
  return { label: "Up to date", tone: "good" };
}

export function expiresSoon(date: ExpiryDate): boolean {
  return date.days !== null && date.days <= SOON_DAYS;
}
