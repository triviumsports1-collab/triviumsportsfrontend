import { describe, expect, it } from "vitest";
import { personLabel, statusLabel } from "@/lib/saas/labels";
import { zonedLocalToIso } from "@/lib/saas/zoned-time";

describe("zonedLocalToIso", () => {
  it("reads the time in the venue's zone, not the browser's", () => {
    expect(zonedLocalToIso("2026-10-01T15:00", "America/Chicago")).toBe("2026-10-01T20:00:00.000Z");
    expect(zonedLocalToIso("2026-01-15T09:30", "America/New_York")).toBe("2026-01-15T14:30:00.000Z");
    expect(zonedLocalToIso("2026-07-04T12:00", "UTC")).toBe("2026-07-04T12:00:00.000Z");
  });

  it("handles the days the clocks change", () => {
    // 2026-03-08: 2:30 does not exist in New York; it moves forward by the hour skipped.
    expect(zonedLocalToIso("2026-03-08T03:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
    // 2026-11-01: 1:30 happens twice; the first (still daylight time) is taken.
    expect(zonedLocalToIso("2026-11-01T01:30", "America/New_York")).toBe("2026-11-01T05:30:00.000Z");
  });
});

describe("labels", () => {
  it("shows words, never enum values", () => {
    expect(statusLabel("SUBMITTED")).toBe("Waiting for approval");
    expect(statusLabel("SOME_NEW_STATE")).toBe("Some new state");
    expect(statusLabel(null)).toBe("—");
  });

  it("names a person without ever falling back to an id", () => {
    expect(personLabel("Ana Ruiz", "ana@example.com")).toBe("Ana Ruiz");
    expect(personLabel("  ", "ana@example.com")).toBe("ana@example.com");
    expect(personLabel(null, null)).toBe("Coach");
  });
});
