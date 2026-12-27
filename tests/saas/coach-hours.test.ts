import { describe, expect, it } from "vitest";
import type { Shift, Timesheet, VisaSnapshot } from "@/lib/api/types";
import { needsFullLoad } from "@/lib/auth/access";
import { coachHoursBadge, expiryBadge, expiryDates, hoursView, newestFirst, readHoursView, splitShifts } from "@/lib/saas/coach-hours";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { payoutBadge } from "@/lib/saas/status";
import { describeHours, formatDate, formatDateRange, formatSpanInZone } from "@/lib/saas/time-format";

const row = (over: Partial<Timesheet>) => ({ id: "a", status: "DRAFT", periodStart: "2026-12-01", ...over }) as Timesheet;

describe("coach hours", () => {
  it("puts every status under the right filter", () => {
    const views = (["DRAFT", "SUBMITTED", "DISPUTED", "REJECTED", "APPROVED", "LOCKED", "WITHDRAWN"] as const).map((status) =>
      hoursView(row({ status })),
    );
    expect(views).toEqual(["drafts", "review", "review", "sent-back", "approved", "approved", null]);
  });

  it("shows an entry the club answers for Trivium as in review, not as sent back", () => {
    const entry = row({ status: "REJECTED", triviumAsks: true, turn: "CLUB" });
    expect(hoursView(entry)).toBe("review");
    expect(coachHoursBadge(entry).label).toBe("With your club");
  });

  it("falls back to all hours for an unknown filter", () => {
    expect(readHoursView("nonsense")).toBe("all");
    expect(readHoursView(["drafts"])).toBe("all");
    expect(readHoursView("drafts")).toBe("drafts");
  });

  it("orders one day's entries by start time", () => {
    const rows = [
      row({ id: "old", periodStart: "2026-11-30" }),
      row({ id: "morning", startedAt: "2026-12-01T15:00:00Z" }),
      row({ id: "evening", startedAt: "2026-12-01T23:00:00Z" }),
    ];
    expect(newestFirst(rows).map((item) => item.id)).toEqual(["evening", "morning", "old"]);
  });

  it("splits shifts by when they end", () => {
    const shift = (id: string, startsAt: string, endsAt: string) => ({ id, startsAt, endsAt }) as Shift;
    const { upcoming, past } = splitShifts(
      [
        shift("later", "2026-12-29T10:00:00Z", "2026-12-29T12:00:00Z"),
        shift("first", "2026-12-01T10:00:00Z", "2026-12-01T12:00:00Z"),
        shift("running", "2026-12-27T10:00:00Z", "2026-12-27T14:00:00Z"),
        shift("second", "2026-12-02T10:00:00Z", "2026-12-02T12:00:00Z"),
      ],
      new Date("2026-12-27T12:00:00Z"),
    );
    expect(upcoming.map((item) => item.id)).toEqual(["running", "later"]);
    expect(past.map((item) => item.id)).toEqual(["second", "first"]);
  });
});

describe("work authorization dates", () => {
  it("counts whole days and says when a date is near", () => {
    const [status, ead, passport] = expiryDates(
      { statusExpiresOn: "2026-12-26", eadExpiresOn: "2027-03-27" } as VisaSnapshot,
      "2026-12-27",
    );
    expect([status.days, ead.days, passport.days]).toEqual([-1, 90, null]);
    expect([-1, 0, 1, 90, 91, null].map((days) => expiryBadge(days).label)).toEqual([
      "Expired",
      "Expires today",
      "Expires in 1 day",
      "Expires in 90 days",
      "Up to date",
      "No date added",
    ]);
  });
});

describe("dates and pages", () => {
  it("shows a calendar day as it is, whatever the server's time zone", () => {
    expect(formatDate("2026-12-28")).toBe("Dec 28, 2026");
    expect(formatDateRange("2026-12-14", "2026-12-27")).toBe("Dec 14 – Dec 27, 2026");
    expect(formatDateRange("2026-12-28", "2027-01-10")).toBe("Dec 28, 2026 – Jan 10, 2027");
    expect(formatDateRange("2026-12-28", "2026-12-28")).toBe("Dec 28, 2026");
    expect(describeHours({ periodStart: "2026-10-01", periodEnd: "2026-10-01", minutesWorked: 90 })).toBe("Oct 1, 2026 · 1 h 30 min");
  });

  it("names the zone once, or twice when the clocks change during the work", () => {
    expect(formatSpanInZone("2026-12-28T15:00:00Z", "2026-12-28T17:30:00Z", "America/Chicago")).toBe("Dec 28, 9:00 AM – 11:30 AM CST");
    expect(formatSpanInZone("2026-11-01T04:00:00Z", "2026-11-01T08:00:00Z", "America/New_York")).toBe(
      "Nov 1, 12:00 AM EDT – 3:00 AM EST",
    );
  });

  it("gives the nearest page for any number in the address", () => {
    const rows = Array.from({ length: 51 }, (_, index) => index);
    expect(slicePage(rows, "2", 25)).toMatchObject({ page: 2, pages: 3, from: 26, to: 50, total: 51 });
    expect(slicePage(rows, "99", 25)).toMatchObject({ page: 3, from: 51, to: 51 });
    for (const odd of ["-1", "x", undefined, ["2"]]) expect(slicePage(rows, odd, 25).page).toBe(1);
    expect(slicePage([], undefined, 25)).toMatchObject({ page: 1, pages: 1, from: 0, to: 0, total: 0 });
  });

  it("leaves defaults out of addresses", () => {
    expect(withQuery("/a", { view: undefined, page: undefined })).toBe("/a");
    expect(withQuery("/a", { view: "past", page: 2 })).toBe("/a?view=past&page=2");
  });
});

it("never calls a payment recorded by mistake paid", () => {
  expect(payoutBadge({ state: "PAID", voided: true })).toEqual({ label: "Not sent yet, still owed to you", tone: "waiting" });
});

it("knows which addresses need a full page load, with or without a query", () => {
  expect(needsFullLoad("/dashboard/coach/timesheets?view=drafts")).toBe(true);
  expect(needsFullLoad("/dashboard/coach/timesheets#needs-reply")).toBe(true);
  expect(needsFullLoad("/dashboard/coach/pay")).toBe(false);
});
