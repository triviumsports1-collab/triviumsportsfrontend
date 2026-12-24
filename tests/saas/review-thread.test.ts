import { describe, expect, it } from "vitest";
import type { ReviewEvent } from "@/lib/api/types";
import {
  answeredBy,
  coachAnswered,
  entryChanges,
  needsClubReply,
  needsCoachReply,
  reviewRounds,
  splitRounds,
  waitsForCoach,
  wallClock,
} from "@/lib/saas/review-thread";

const base: ReviewEvent = {
  round: 1,
  kind: "QUERY",
  category: "WRONG_TIME",
  message: "Did you finish at 11:30?",
  side: "CLUB",
  createdAt: "2026-07-06T18:00:00Z",
  periodStart: "2026-07-06",
  periodEnd: "2026-07-06",
  minutesWorked: 150,
  startedAt: "2026-07-06T13:00:31Z",
  endedAt: "2026-07-06T15:30:00Z",
  breakMinutes: 0,
  timeZone: "America/New_York",
  notes: null,
};

describe("review thread", () => {
  it("pairs questions with answers, newest round first", () => {
    const rounds = reviewRounds([base, { ...base, kind: "REPLY" }, { ...base, round: 2 }]);
    expect(rounds.map((item) => [item.round, Boolean(item.query), Boolean(item.reply)])).toEqual([
      [2, true, false],
      [1, true, true],
    ]);
    expect(reviewRounds(null)).toEqual([]);
  });

  it("knows whose turn it is", () => {
    const asked = { ...base, side: "TRIVIUM" as const };
    const askedCoach = { ...base, round: 2 };
    const coachReply = { ...askedCoach, kind: "REPLY" as const, side: "COACH" as const };
    const clubReply = { ...asked, kind: "REPLY" as const, side: "CLUB" as const };
    const open = { status: "REJECTED" as const, triviumAsks: true };
    const club = { ...open, turn: "CLUB" as const, reviewThread: [asked] };
    const coach = { ...open, turn: "COACH" as const, reviewThread: [asked, askedCoach] };
    const back = { ...open, turn: "CLUB" as const, reviewThread: [asked, askedCoach, coachReply] };
    expect([club, coach, back].map(needsClubReply)).toEqual([true, false, true]);
    expect([club, coach, back].map(waitsForCoach)).toEqual([false, true, false]);
    expect([club, coach, back].map(needsCoachReply)).toEqual([false, true, false]);
    expect([club, coach, back].map(coachAnswered)).toEqual([false, false, true]);
    // The club's own question, and entries sent back while queries were off.
    expect(needsCoachReply({ status: "REJECTED", turn: "COACH", triviumAsks: false, reviewThread: [base] })).toBe(true);
    expect(needsCoachReply({ status: "REJECTED", reviewThread: null })).toBe(true);
    expect(needsCoachReply({ status: "SUBMITTED", reviewThread: null })).toBe(false);

    const submitted = { status: "SUBMITTED" as const };
    // The club answers round one last, after the coach answered round two.
    expect(answeredBy({ ...submitted, reviewThread: [asked, askedCoach, coachReply, clubReply] })).toBe("CLUB");
    expect(answeredBy({ ...submitted, reviewThread: [base, { ...base, kind: "REPLY", side: "COACH" }] })).toBe("COACH");
    expect(answeredBy({ ...submitted, reviewThread: [asked, { ...clubReply, side: "TRIVIUM" }] })).toBeNull();
    expect(answeredBy({ status: "APPROVED", reviewThread: [asked, clubReply] })).toBeNull();
    expect(answeredBy({ ...submitted, reviewThread: null })).toBeNull();
  });

  it("keeps Trivium's question in view with what the club asked the coach", () => {
    const asked = { ...base, round: 2, side: "TRIVIUM" as const };
    const askedCoach = { ...base, round: 3 };
    const reply = { kind: "REPLY" as const };
    const chain = [base, { ...base, ...reply }, asked, askedCoach, { ...askedCoach, ...reply, side: "COACH" as const }];
    const answered = [...chain, { ...asked, ...reply, side: "CLUB" as const }];
    const shape = (thread: ReviewEvent[]) => {
      const { current, earlier } = splitRounds(thread);
      return [current.map((item) => item.round), earlier.map((item) => item.round)];
    };
    expect(shape(chain)).toEqual([[2, 3], [1]]);
    expect(shape(answered)).toEqual([[2, 3], [1]]);
    expect(shape([...answered, { ...base, round: 4 }])).toEqual([[4], [3, 2, 1]]);
    expect(shape([base, askedCoach])).toEqual([[3], [1]]);
    expect(splitRounds(null)).toEqual({ current: [], earlier: [] });
  });

  it("lists only what changed", () => {
    const after = { ...base, kind: "REPLY" as const, endedAt: "2026-07-06T15:00:00Z", minutesWorked: 120 };
    expect(entryChanges(base, after).map((change) => change.label)).toEqual(["End", "Total"]);
    expect(entryChanges(base, { ...base, kind: "REPLY" })).toEqual([]);
  });

  it("compares dates and minutes on older entries", () => {
    const old = { ...base, startedAt: null, endedAt: null, timeZone: null };
    expect(entryChanges(old, { ...old, minutesWorked: 90, notes: "Juniors" })).toEqual([
      { label: "Total", before: "2 h 30 min", after: "1 h 30 min" },
      { label: "Notes", before: "None", after: "Juniors" },
    ]);
  });

  it("shows the venue's own clock, including midnight", () => {
    expect(wallClock("2026-07-06T13:00:31Z", "America/New_York")).toEqual({ date: "2026-07-06", time: "09:00" });
    expect(wallClock("2026-07-07T04:00:00Z", "America/New_York")).toEqual({ date: "2026-07-07", time: "00:00" });
  });
});
