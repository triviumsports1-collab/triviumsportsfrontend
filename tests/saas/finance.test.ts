import { describe, expect, it } from "vitest";
import type { FinanceHistoryEntry, FinanceInvoice, PayoutBatch, PayPeriod } from "@/lib/api/types";
import { actionText, batchSteps, byText, lastOf, periodSteps, whoText } from "@/lib/saas/finance-history";
import { financeWork, invoiceFilter, matches, together, type FinanceWork } from "@/lib/saas/finance-lists";
import { booksToday, momentTimeText } from "@/lib/saas/payment-text";
import { payoutLineBadge } from "@/lib/saas/status";

const entry = (action: string, more: Partial<FinanceHistoryEntry> = {}): FinanceHistoryEntry => ({
  recordId: "r1",
  at: "2026-12-24T21:12:00Z",
  action,
  actor: "ana@triviumsports.test",
  actorKind: "STAFF",
  byMe: false,
  reason: null,
  ...more,
});
const batch = (more: Partial<PayoutBatch> = {}): PayoutBatch => ({
  id: "b1",
  payPeriodId: "p1",
  periodStartsOn: "2026-12-07",
  periodEndsOn: "2026-12-20",
  currency: "USD",
  runNo: 1,
  status: "CALCULATED",
  totalMinor: 6000,
  lineCount: 3,
  pendingCount: 3,
  calculatedAt: "2026-12-24T21:12:00Z",
  calculatedByMe: false,
  approvedAt: null,
  approvedByMe: false,
  exportedAt: null,
  cancelledAt: null,
  cancelReason: null,
  lines: [],
  held: [],
  ...more,
});
const invoice = (more: Partial<FinanceInvoice> = {}): FinanceInvoice => ({
  id: "i1",
  organizationId: "o1",
  organizationName: "North Courts",
  status: "ISSUED",
  currency: "USD",
  totalCents: 24000,
  creditedCents: 0,
  periodStart: "2026-12-07",
  periodEnd: "2026-12-20",
  issuedAt: null,
  deliveryStatus: "SYNCED",
  deliveryError: null,
  invoiceNumber: "INV-1",
  dueOn: null,
  balanceCents: 24000,
  payment: null,
  ...more,
});
const period = (more: Partial<PayPeriod> = {}): PayPeriod => ({
  id: "p1",
  startsOn: "2026-12-07",
  endsOn: "2026-12-20",
  status: "OPEN",
  timeZone: "America/New_York",
  submitCutoff: "2026-12-21T17:00:00Z",
  closesAt: "2026-12-22T17:00:00Z",
  closedAt: null,
  lockedAt: null,
  totals: [],
  ...more,
});
const nothing: FinanceWork = {
  versions: [],
  requests: [],
  batches: [],
  adjustments: [],
  credits: [],
  invoices: [],
  ready: [],
  periods: [],
  problems: { problems: [], failedEvents: [] },
};

describe("who did what", () => {
  it("names Trivium people, and only says the side for everybody else", () => {
    expect(whoText(entry("X"))).toBe("ana@triviumsports.test");
    expect(whoText(entry("X", { byMe: true }))).toBe("you");
    expect(whoText(entry("X", { actor: null }))).toBe("a removed account");
    expect(whoText(entry("X", { actor: null, actorKind: "CLUB" }))).toBe("the club");
    expect(byText(entry("X", { actorKind: "SYSTEM", actor: null }))).toBe(" automatically");
    expect(byText(undefined)).toBe("");
    // The record itself says it was me, also when the names could not be loaded.
    expect(byText(undefined, true)).toBe(" by you");
  });

  it("reads known steps as words and never shows a code for new ones", () => {
    expect(actionText("PAYOUT_LINE_VOIDED")).toBe("Undone, recorded by mistake");
    expect(actionText("SOMETHING_NEW")).toBe("Something new");
  });

  it("takes the last time a step happened", () => {
    expect(lastOf([entry("A", { reason: "1" }), entry("A", { reason: "2" }), entry("B")], "A")?.reason).toBe("2");
    expect(lastOf(undefined, "A")).toBeUndefined();
  });

  it("tells an invoice and its payment as one story", () => {
    const told = together([entry("INVOICE_ISSUE", { at: "2026-12-01T00:00:00Z" })], undefined, [
      entry("PAYMENT_RECORDED", { at: "2026-11-01T00:00:00Z" }),
    ]);
    expect(told.map((item) => item.action)).toEqual(["PAYMENT_RECORDED", "INVOICE_ISSUE"]);
  });

  it("shows moments and today in the zone of the books", () => {
    expect(momentTimeText("2026-12-24T21:12:00Z")).toMatch(/^Dec 24, 4:12\sPM EST$/);
    expect(booksToday(new Date("2026-12-25T03:00:00Z"))).toBe("2026-12-24");
  });
});

describe("batchSteps", () => {
  const states = (value: PayoutBatch) => batchSteps(value, undefined).map((step) => step.state);

  it("blocks the person who calculated it from approving", () => {
    expect(states(batch({ calculatedByMe: true }))).toEqual(["done", "blocked", "later"]);
    expect(states(batch())).toEqual(["done", "now", "later"]);
  });

  it("names both people and counts the payments", () => {
    const steps = batchSteps(
      batch({ status: "PARTIALLY_PAID", pendingCount: 1, approvedAt: "2026-12-24T22:00:00Z", approvedByMe: true }),
      [entry("PAYOUT_BATCH_CALCULATE")],
    );
    expect(steps[0].note).toContain("by ana@triviumsports.test");
    expect(steps[1].note).toContain("by you");
    expect(steps[2]).toMatchObject({ state: "now", note: "2 of 3 recorded" });
  });

  it("stops at a cancellation and says why", () => {
    const steps = batchSteps(batch({ status: "CANCELLED", cancelledAt: "2026-12-24T22:00:00Z", cancelReason: "Wrong rate" }), undefined);
    expect(steps).toHaveLength(2);
    expect(steps[1]).toMatchObject({ state: "stopped" });
    expect(steps[1].note).toContain("Wrong rate");
  });
});

describe("periodSteps", () => {
  it("moves from hours to closed, locked and paid", () => {
    const states = (value: PayPeriod, paid = false) => periodSteps(value, undefined, paid).map((step) => step.state);
    expect(states(period())).toEqual(["now", "later", "later", "later"]);
    expect(states(period({ status: "CLOSED" }))).toEqual(["done", "done", "now", "later"]);
    expect(states(period({ status: "LOCKED" }))).toEqual(["done", "done", "done", "now"]);
    expect(states(period({ status: "LOCKED" }), true)).toEqual(["done", "done", "done", "done"]);
  });
});

describe("financeWork", () => {
  it("offers only what this person may decide, and lists the rest apart", () => {
    const waiting = (recordedByMe: boolean) =>
      invoice({ payment: { status: "AWAITING_APPROVAL", recordedByMe } as FinanceInvoice["payment"] });
    const { mine, others } = financeWork({
      ...nothing,
      batches: [batch({ calculatedByMe: true })],
      adjustments: [{ status: "PROPOSED", proposedByMe: true }, { status: "PROPOSED", proposedByMe: false }, { status: "APPROVED", proposedByMe: false }],
      credits: [{ status: "REQUESTED", requestedByMe: true }],
      requests: [{ state: "AWAITING_RATE_APPROVAL", mayDecide: false }, { state: "AWAITING_READINESS", mayDecide: true }],
      invoices: [waiting(true), waiting(false)],
    });
    expect(mine.map((item) => item.title)).toEqual(["1 club payment to approve", "1 pay correction to decide"]);
    expect(others.map((item) => item.title)).toEqual([
      "1 payout batch you calculated",
      "1 club payment you recorded",
      "1 pay correction you proposed",
      "1 credit you asked for",
      "1 rate change you asked for",
    ]);
  });

  it("opens the record itself when there is only one", () => {
    const one = financeWork({ ...nothing, batches: [batch()], periods: [period({ status: "CLOSED" })] }).mine;
    expect(one.map((item) => item.href)).toEqual(["/dashboard/finance/payouts/b1", "/dashboard/finance/periods/p1"]);
    const two = financeWork({ ...nothing, batches: [batch(), batch({ id: "b2" })] }).mine;
    expect(two[0]).toMatchObject({ title: "2 payout batches to approve", href: "/dashboard/finance/payouts" });
  });

  it("does not ask for payments of a batch that is cancelled or finished", () => {
    const batches = [batch({ status: "CANCELLED" }), batch({ status: "PAID", pendingCount: 0 })];
    expect(financeWork({ ...nothing, batches })).toEqual({ mine: [], others: [] });
  });

  it("does not chase an overdue invoice that credits cover", () => {
    expect(financeWork({ ...nothing, invoices: [invoice({ status: "PAST_DUE", balanceCents: 0 })] }).mine).toEqual([]);
  });
});

describe("finding records", () => {
  it("matches every word in any order", () => {
    expect(matches("inv north", "North Courts", "INV-1")).toBe(true);
    expect(matches("north south", "North Courts", null)).toBe(false);
    expect(matches("", null)).toBe(true);
  });

  it("ignores a filter that does not exist", () => {
    expect(invoiceFilter("late")).toBe("late");
    expect(invoiceFilter("toString")).toBeUndefined();
    expect(invoiceFilter(["late"])).toBeUndefined();
  });

  it("never reads a voided payment as money that left", () => {
    const line = { status: "RETURNED", voided: true, onlineUnderWay: false, amountMinor: 6000 } as const;
    expect(payoutLineBadge(line)).toEqual({ label: "Recorded by mistake, still owed", tone: "problem" });
    expect(payoutLineBadge({ ...line, amountMinor: 0 }).label).toBe("Nothing to pay");
  });
});
