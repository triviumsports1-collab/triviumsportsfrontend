import { describe, expect, it } from "vitest";
import { clubWarning, unpaidItemText } from "@/lib/saas/margin-text";

describe("clubWarning", () => {
  const check = { kind: "ABOVE_CLUB_RATE", payAfterMinor: 9001, clubPaysMinor: 9000 } as const;

  it("says what Trivium pays when pay goes above the club's bill", () => {
    const text = clubWarning({ clubCheck: check, currency: "USD", status: "PROPOSED" });
    expect(text).toContain("$90.01");
    expect(text).toContain("the club pays $90.00");
    expect(text).toContain("would pay the $0.01 difference");
    expect(clubWarning({ clubCheck: check, currency: "USD", status: "APPROVED" })).toContain("Trivium pays the $0.01");
  });

  it("covers amounts no club is billed for, and stays quiet otherwise", () => {
    const amount = { kind: "NOT_BILLED", payAfterMinor: 2500, clubPaysMinor: 0 } as const;
    expect(clubWarning({ clubCheck: amount, currency: "USD", status: "PROPOSED" })).toContain("No club is billed for this $25.00");
    expect(clubWarning({ clubCheck: null, currency: "USD", status: "PROPOSED" })).toBeNull();
    expect(clubWarning({ currency: "USD", status: "PROPOSED" })).toBeNull();
  });
});

describe("unpaidItemText", () => {
  it("names the invoice and its due day", () => {
    const item = { invoiceNumber: "INV-1042", dueOn: "2026-12-01", payMinor: 1 };
    expect(unpaidItemText({ ...item, state: "OVERDUE" })).toBe("Invoice INV-1042, overdue since Dec 1, 2026");
    expect(unpaidItemText({ ...item, state: "UNPAID" })).toBe("Invoice INV-1042, not paid, due Dec 1, 2026");
    expect(unpaidItemText({ ...item, state: "NOT_INVOICED", invoiceNumber: null, dueOn: null })).toBe("Hours not invoiced yet");
  });
});
