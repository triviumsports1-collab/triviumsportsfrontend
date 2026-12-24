import { describe, expect, it } from "vitest";
import type { ClubPayment, Invoice, PaymentStatus } from "@/lib/api/types";
import { clubInvoiceState, dayText, invoiceName, momentText, paidWith, stillConfirming } from "@/lib/saas/payment-text";
import { lineStatusText } from "@/lib/saas/payout-text";

const payment = (status: PaymentStatus, more: Partial<ClubPayment> = {}): ClubPayment => ({
  channel: "ONLINE",
  method: "CARD",
  status,
  amountMinor: 24000,
  refundedMinor: 0,
  currency: "USD",
  reference: null,
  paidOn: null,
  settledAt: null,
  ...more,
});
const state = (status: Invoice["status"], paid: ClubPayment | null = null, balanceCents = 24000) =>
  clubInvoiceState({ status, dueOn: null, balanceCents, payment: paid });

describe("clubInvoiceState", () => {
  it("offers payment only while money is owed and none is on its way", () => {
    expect(state("ISSUED")).toMatchObject({ label: "To pay", payable: true, note: null });
    expect(state("PAST_DUE")).toMatchObject({ label: "Past due", tone: "late", payable: true });
    expect(state("ISSUED", payment("OPEN")).payable).toBe(true);
    expect(state("ISSUED", payment("PROCESSING"))).toMatchObject({ tone: "waiting", payable: false });
    expect(state("PAST_DUE", payment("AWAITING_APPROVAL")).payable).toBe(false);
    expect(state("ISSUED", null, 0)).toMatchObject({ label: "Nothing to pay", payable: false });
    for (const status of ["PAID", "VOID", "DRAFT"] as const) expect(state(status).payable).toBe(false);
  });

  it("explains a payment that did not count", () => {
    for (const status of ["FAILED", "RETURNED", "VOIDED"] as const) {
      expect(state("ISSUED", payment(status))).toMatchObject({ payable: true, note: expect.any(String) });
    }
    expect(state("ISSUED", payment("EXPIRED")).note).toBeNull();
  });

  it("says how a paid invoice was paid, and what was refunded", () => {
    const check = payment("SUCCEEDED", { method: "CHEQUE", reference: "1042", paidOn: "2026-12-24", refundedMinor: 5000 });
    expect(state("PAID", check).note).toBe("Check · ref 1042 · Dec 24, 2026 · $50.00 refunded");
    expect(paidWith(payment("SUCCEEDED", { method: null, settledAt: "2026-12-24T03:00:00Z" }))).toBe("Online payment · Dec 23, 2026");
  });
});

describe("payment text", () => {
  it("keeps a day a day and reads moments in the books' time zone", () => {
    expect(dayText("2026-01-01")).toBe("Jan 1, 2026");
    expect(momentText("2026-01-01T03:00:00Z")).toBe("Dec 31, 2025");
  });

  it("names invoices from before numbering by their dates", () => {
    const dates = { periodStart: "2026-09-01", periodEnd: "2026-09-02" };
    expect(invoiceName({ invoiceNumber: "TS-2026-00001", ...dates })).toBe("Invoice TS-2026-00001");
    expect(invoiceName({ invoiceNumber: null, ...dates })).toBe("Invoice for Sep 1, 2026 – Sep 2, 2026");
  });

  it("waits only while the payment page has not answered", () => {
    expect(stillConfirming(payment("OPEN"))).toBe(true);
    expect(stillConfirming(payment("PROCESSING"))).toBe(false);
    expect(stillConfirming(null)).toBe(false);
  });

  it("tells a voided payout from money that came back", () => {
    const line = { status: "RETURNED" as const, onlineUnderWay: false };
    expect(lineStatusText({ ...line, voided: true })).toBe("Recorded by mistake, still owed");
    expect(lineStatusText({ ...line, voided: false })).toBe("Returned, still owed");
    expect(lineStatusText({ status: "PENDING", voided: false, onlineUnderWay: true })).toBe("Online payment on its way");
  });
});
