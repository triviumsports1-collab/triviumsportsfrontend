import type { QueryCategory, ReviewEvent, Timesheet } from "@/lib/api/types";
import { formatDuration, formatInZone } from "@/lib/saas/time-format";

/** What a club can ask about, in the order offered. */
export const QUERY_CATEGORIES: { value: QueryCategory; label: string }[] = [
  { value: "WRONG_TIME", label: "Start or end time" },
  { value: "LOCATION", label: "Location" },
  { value: "BREAK", label: "Break" },
  { value: "NO_SHIFT", label: "No shift scheduled" },
  { value: "MISSING_NOTES", label: "Missing notes" },
  { value: "OTHER", label: "Something else" },
];

export function categoryLabel(value: QueryCategory | null | undefined): string | null {
  return QUERY_CATEGORIES.find((item) => item.value === value)?.label ?? null;
}

export type ReviewRound = { round: number; query: ReviewEvent | null; reply: ReviewEvent | null };

/** Pairs each question with its answer, newest round first. */
export function reviewRounds(thread: readonly ReviewEvent[] | null | undefined): ReviewRound[] {
  const rounds = new Map<number, ReviewRound>();
  for (const event of thread ?? []) {
    const round = rounds.get(event.round) ?? { round: event.round, query: null, reply: null };
    if (event.kind === "QUERY") round.query = event;
    else round.reply = event;
    rounds.set(event.round, round);
  }
  return [...rounds.values()].sort((a, b) => b.round - a.round);
}

/**
 * What to show first: the latest question from Trivium with everything the club asked the coach about it, or just the
 * latest question when the club asked something of its own since. The rest is folded away.
 */
export function splitRounds(thread: readonly ReviewEvent[] | null | undefined): {
  current: ReviewRound[];
  earlier: ReviewRound[];
} {
  const rounds = reviewRounds(thread);
  const asked = rounds.find((item) => item.query?.side === "TRIVIUM");
  const last = thread?.at(-1);
  if (!asked || (asked.reply && last?.round !== asked.round)) {
    return { current: rounds.slice(0, 1), earlier: rounds.slice(1) };
  }
  return {
    current: rounds.filter((item) => item.round >= asked.round).reverse(),
    earlier: rounds.filter((item) => item.round < asked.round),
  };
}

type ThreadRow = Pick<Timesheet, "status" | "reviewThread" | "turn" | "triviumAsks">;

/** Trivium's question is open and the club has the entry. The API checks who is asking. */
export function needsClubReply(row: ThreadRow): boolean {
  return row.triviumAsks === true && row.turn === "CLUB";
}

/** The club asked the coach before answering Trivium, and the coach has not replied. */
export function waitsForCoach(row: ThreadRow): boolean {
  return row.triviumAsks === true && row.turn === "COACH";
}

/** A sent-back entry the coach has to answer: not one the club is answering for Trivium. */
export function needsCoachReply(row: ThreadRow): boolean {
  return row.status === "REJECTED" && row.turn !== "CLUB";
}

/** Who answered last on an entry that is back for review. Null after Trivium took its question back. */
export function answeredBy(row: ThreadRow): "CLUB" | "COACH" | null {
  const last = row.status === "SUBMITTED" ? row.reviewThread?.at(-1) : null;
  return last?.kind === "REPLY" && last.side !== "TRIVIUM" ? last.side : null;
}

/** The coach has answered the club while Trivium's question is still open. */
export function coachAnswered(row: ThreadRow): boolean {
  const last = row.reviewThread?.at(-1);
  return row.triviumAsks === true && last?.kind === "REPLY" && last.side === "COACH";
}

export type EntryChange = { label: string; before: string; after: string };

/** What the coach changed between the question and the answer. Empty when they only explained. */
export function entryChanges(before: ReviewEvent, after: ReviewEvent): EntryChange[] {
  const changes: EntryChange[] = [];
  const add = (label: string, old: string, now: string) => {
    if (old !== now) changes.push({ label, before: old, after: now });
  };
  if (before.startedAt && after.startedAt && before.endedAt && after.endedAt) {
    const zone = after.timeZone ?? "UTC";
    add("Start", formatInZone(before.startedAt, zone), formatInZone(after.startedAt, zone));
    add("End", formatInZone(before.endedAt, zone), formatInZone(after.endedAt, zone));
    add("Break", `${before.breakMinutes} min`, `${after.breakMinutes} min`);
  } else {
    add("From", before.periodStart, after.periodStart);
    add("To", before.periodEnd, after.periodEnd);
  }
  add("Total", formatDuration(before.minutesWorked), formatDuration(after.minutesWorked));
  add("Notes", before.notes?.trim() || "None", after.notes?.trim() || "None");
  return changes;
}

/** The venue's wall-clock date and time for form fields: { date: "2026-07-06", time: "09:00" }. */
export function wallClock(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}
