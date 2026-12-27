import { describe, expect, it } from "vitest";
import type { TimeException } from "@/lib/api/types";
import { splitQueue } from "@/lib/saas/ops-hours";
import { apiPage, serverSlice } from "@/lib/saas/paging";
import { leadBadge } from "@/lib/saas/status";
import { placementDates } from "@/lib/saas/time-format";

const item = (kind: TimeException["kind"], turn?: "TRIVIUM" | "CLUB") =>
  ({ kind, entry: turn ? { turn } : null }) as unknown as TimeException;

describe("the hours queue", () => {
  it("gives Trivium what only Trivium can move on", () => {
    const disputed = item("DISPUTED", "TRIVIUM");
    const openClock = item("OPEN_CLOCK");
    const answered = item("WAITING", "TRIVIUM");
    const forClub = item("WAITING", "CLUB");
    const asked = item("AWAITING_ANSWER", "CLUB");
    expect(splitQueue([forClub, disputed, asked, openClock, answered])).toEqual({
      attention: [disputed, openClock, answered],
      asked: [asked],
      waiting: [forClub],
    });
  });
});

describe("pages that the API counts from 0", () => {
  it("reads any address", () => {
    expect([undefined, "1", "3", "0", "-2", "x", ["2"]].map(apiPage)).toEqual([0, 0, 2, 0, 0, 0, 0]);
  });

  it("leads back to the last page from past the end", () => {
    expect(serverSlice({ content: [], page: 9, size: 25, totalElements: 60 }).page - 1).toBe(3);
  });
});

describe("words", () => {
  it("writes placement dates out", () => {
    expect(placementDates({ startsOn: "2026-12-01", endsOn: null })).toBe("From Dec 1, 2026, no end date");
    expect(placementDates({ startsOn: "2026-12-01", endsOn: "2027-03-03" })).toBe("Dec 1, 2026 – Mar 3, 2027");
    expect(placementDates({})).toBe("No dates set");
  });

  it("marks a new lead as waiting", () => {
    expect(leadBadge("NEW")).toEqual({ label: "New", tone: "waiting" });
  });
});
