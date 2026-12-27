import type { ClubPayment, Invoice, PaymentMethod, PaymentProblem, PaymentStatus } from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { formatInZone } from "@/lib/saas/time-format";

export const METHOD_TEXT: Record<PaymentMethod, string> = {
  CARD: "Card",
  ACH_DEBIT: "Bank debit",
  BANK_TRANSFER: "Bank transfer",
  CHEQUE: "Check",
  CASH: "Cash",
  OTHER: "Other",
};

/** What a person can record by hand. Card and bank debit only come from the online payment page. */
export const OFFLINE_METHODS = ["BANK_TRANSFER", "CHEQUE", "CASH", "OTHER"] as const;

/** Finance's words for each step of a payment. */
export const PAYMENT_STATUS_TEXT: Record<PaymentStatus, string> = {
  CREATED: "Payment page being opened",
  OPEN: "Payment page open",
  CLOSING: "Payment page being closed",
  PROCESSING: "On its way from the bank",
  AWAITING_APPROVAL: "Waiting for a second person",
  SUCCEEDED: "Received",
  EXPIRED: "Payment page closed without paying",
  FAILED: "Did not go through",
  REJECTED: "Not approved",
  RETURNED: "Came back",
  VOIDED: "Voided",
};

export const PROBLEM_TEXT: Record<PaymentProblem["kind"], { title: string; help: string }> = {
  DUPLICATE: {
    title: "Paid twice",
    help: "Money arrived for an invoice that was already paid or being paid another way. Refund the extra payment with the payment provider.",
  },
  AMOUNT_MISMATCH: {
    title: "Wrong amount",
    help: "The amount that arrived is not what is owed, so the invoice is not marked paid. Refund it or credit the difference.",
  },
  UNMATCHED: {
    title: "Payment without an open invoice",
    help: "We could not match this to a payment that is still open. Find it with the payment provider.",
  },
  REFUND: {
    title: "Refunded",
    help: "The invoice stays paid. Check whether the club still owes this amount and whether coach pay changes.",
  },
  DISPUTE: {
    title: "Disputed by the club's bank",
    help: "Answer it with the payment provider before their deadline. If it is lost, the invoice opens again.",
  },
};

/** The time zone the books are kept in. The API uses the same one to refuse future payment dates. */
export const BOOKS_ZONE = "America/New_York";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const MOMENT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: BOOKS_ZONE,
});

/** "Dec 24, 2026" from "2026-12-24", without shifting the day. */
export function dayText(isoDay: string): string {
  return DAY.format(new Date(`${isoDay.slice(0, 10)}T00:00:00Z`));
}

/** The day something happened, in the time zone the books are kept in. */
export function momentText(iso: string): string {
  return MOMENT.format(new Date(iso));
}

/** "Dec 24, 4:12 PM EST": when something happened, in the time zone the books are kept in. */
export function momentTimeText(iso: string): string {
  return formatInZone(iso, BOOKS_ZONE);
}

/** Today for the books, as "2026-12-24". */
export function booksToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: BOOKS_ZONE }).format(now);
}

export function invoiceName(invoice: { invoiceNumber: string | null; periodStart: string; periodEnd: string }): string {
  return invoice.invoiceNumber
    ? `Invoice ${invoice.invoiceNumber}`
    : `Invoice for ${dayText(invoice.periodStart)} – ${dayText(invoice.periodEnd)}`;
}

/** "Check · ref 1042 · Dec 24, 2026" */
export function paidWith(payment: ClubPayment): string {
  return [
    payment.method ? METHOD_TEXT[payment.method] : "Online payment",
    payment.reference ? `ref ${payment.reference}` : null,
    payment.paidOn ? dayText(payment.paidOn) : payment.settledAt ? momentText(payment.settledAt) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export type InvoiceTone = "due" | "late" | "waiting" | "done" | "quiet";
export type ClubInvoiceState = { label: string; tone: InvoiceTone; note: string | null; payable: boolean };

type ClubInvoiceFacts = Pick<Invoice, "status" | "dueOn" | "balanceCents" | "payment">;

/** One plain answer to "do I still have to pay this?". The API checks again before it takes any money. */
export function clubInvoiceState(invoice: ClubInvoiceFacts): ClubInvoiceState {
  const { payment } = invoice;
  if (invoice.status === "PAID") {
    const refunded =
      payment && payment.refundedMinor > 0
        ? ` · ${formatMinor(payment.refundedMinor, payment.currency)} refunded`
        : "";
    return { label: "Paid", tone: "done", note: payment ? paidWith(payment) + refunded : null, payable: false };
  }
  if (invoice.status === "VOID") return { label: "Cancelled", tone: "quiet", note: "Nothing to pay.", payable: false };
  if (invoice.status === "DRAFT") return { label: "Draft", tone: "quiet", note: null, payable: false };
  if (payment?.status === "PROCESSING") {
    return {
      label: "Payment on its way",
      tone: "waiting",
      note: "Bank payments can take a few business days. There is nothing more to do.",
      payable: false,
    };
  }
  if (payment?.status === "AWAITING_APPROVAL") {
    return {
      label: "Payment being checked",
      tone: "waiting",
      note: "We have recorded your payment and are checking it. There is nothing more to do.",
      payable: false,
    };
  }
  if (invoice.balanceCents <= 0) {
    return { label: "Nothing to pay", tone: "done", note: "Credits cover this invoice.", payable: false };
  }
  const note =
    payment?.status === "FAILED"
      ? "The last payment did not go through. No money was taken."
      : payment?.status === "RETURNED"
        ? "An earlier payment came back, so this invoice is owed again."
        : payment?.status === "VOIDED"
          ? "An earlier payment was recorded by mistake, so this invoice is still owed."
          : null;
  return invoice.status === "PAST_DUE"
    ? { label: "Past due", tone: "late", note, payable: true }
    : { label: "To pay", tone: "due", note, payable: true };
}

/** After coming back from the payment page: is the answer still on its way? */
export function stillConfirming(payment: ClubPayment | null): boolean {
  return payment !== null && ["CREATED", "OPEN", "CLOSING"].includes(payment.status);
}
