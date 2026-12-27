import { describe, expect, it } from "vitest";
import type { ReviewEvent, Timesheet } from "@/lib/api/types";
import { opensForClub } from "@/lib/auth/access";
import { bulkApprovable, clubDecides, clubHoursBadge, describeSelection } from "@/lib/saas/club-hours";
import { serverSlice } from "@/lib/saas/paging";

const row = (over: Partial<Timesheet>) =>
  ({ id: "a", status: "SUBMITTED", coachUserId: "c1", minutesWorked: 90, periodStart: "2026-12-01", ...over }) as Timesheet;
const event = (over: Partial<ReviewEvent>) => ({ round: 1, kind: "REPLY", side: "COACH", ...over }) as ReviewEvent;

describe("club hours", () => {
  it("never approves together what has to be read first", () => {
    expect(bulkApprovable(row({}))).toBe(true);
    expect(bulkApprovable(row({ flags: ["UNSCHEDULED"] }))).toBe(false);
    expect(bulkApprovable(row({ reviewThread: [event({})] }))).toBe(false);
  });

  it("leaves entries that Trivium handles or that are decided to others", () => {
    expect(clubDecides(row({ flags: ["UNSCHEDULED"] }))).toBe(true);
    expect(clubDecides(row({ turn: "TRIVIUM" }))).toBe(false);
    expect(clubDecides(row({ triviumAsks: true, turn: "CLUB", status: "REJECTED" }))).toBe(false);
    for (const status of ["DRAFT", "APPROVED", "REJECTED", "LOCKED", "DISPUTED", "WITHDRAWN"] as const) {
      expect(clubDecides(row({ status })), status).toBe(false);
    }
  });

  it("says whose turn it is", () => {
    const asked = row({ status: "REJECTED", triviumAsks: true, turn: "CLUB", reviewThread: [event({ kind: "QUERY", side: "TRIVIUM" })] });
    expect(clubHoursBadge(asked).label).toBe("Needs your reply");
    expect(clubHoursBadge(row({ turn: "TRIVIUM", reviewThread: [event({ side: "CLUB" })] })).label).toBe("You answered, waiting for Trivium");
    expect(clubHoursBadge(row({ reviewThread: [event({})] })).label).toBe("Answered, waiting for approval");
    expect(clubHoursBadge(row({ status: "LOCKED" })).label).toBe("Approved and invoiced");
  });

  it("describes a bulk approval exactly", () => {
    expect(describeSelection([row({})])).toBe("1 entry, 1 h 30 min in total, from 1 coach");
    expect(describeSelection([row({}), row({}), row({ coachUserId: "c2", minutesWorked: 60 })])).toBe(
      "3 entries, 4 h in total, from 2 coaches",
    );
  });
});

describe("one page from the API", () => {
  it("counts pages from 1", () => {
    expect(serverSlice({ content: [1, 2], page: 1, size: 25, totalElements: 27 })).toMatchObject({ page: 2, pages: 2, from: 26, to: 27 });
    expect(serverSlice({ content: [], page: 0, size: 25, totalElements: 0 })).toMatchObject({ page: 1, pages: 1, from: 0, to: 0 });
  });
});

describe("a person with different rights in two clubs", () => {
  const club = { organizationName: "", slug: "", verificationStatus: "VERIFIED" as const };
  const viewer = {
    role: "CLUB_DIRECTOR" as const,
    memberships: [
      { ...club, organizationId: "run", memberRole: "CLUB_ADMIN" as const, manage: true, billing: true },
      { ...club, organizationId: "look", memberRole: "CLUB_STAFF" as const, manage: false, billing: false },
    ],
  };
  it("is offered each page only for the clubs it works for", () => {
    for (const page of ["/dashboard/club/timesheets", "/dashboard/club/invoices", "/dashboard/club/compliance"] as const) {
      expect(opensForClub(viewer, page, "run"), page).toBe(true);
      expect(opensForClub(viewer, page, "look"), page).toBe(false);
    }
    expect(opensForClub(viewer, "/dashboard/club/shifts", "look")).toBe(true);
  });
});
