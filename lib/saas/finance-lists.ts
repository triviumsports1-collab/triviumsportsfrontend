import type { AttentionItem } from "@/components/saas/attention-list";
import type {
  CreditNote,
  FinanceHistoryEntry,
  FinanceInvoice,
  PayAdjustment,
  PaymentProblems,
  PayoutBatch,
  PayPeriod,
  RateCardVersion,
  RateRequest,
  ReadyToInvoice,
} from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { formatDateRange } from "@/lib/saas/time-format";

export const INVOICE_FILTERS = {
  late: { label: "Past due", keep: (row: FinanceInvoice) => row.status === "PAST_DUE" && row.balanceCents > 0 },
  owed: {
    label: "Not paid",
    keep: (row: FinanceInvoice) => (row.status === "ISSUED" || row.status === "PAST_DUE") && row.balanceCents > 0,
  },
  approve: { label: "Payment to approve", keep: (row: FinanceInvoice) => row.payment?.status === "AWAITING_APPROVAL" },
  unsent: { label: "Not sent", keep: (row: FinanceInvoice) => row.deliveryStatus === "FAILED" },
  paid: { label: "Paid", keep: (row: FinanceInvoice) => row.status === "PAID" },
} as const;
export type InvoiceFilter = keyof typeof INVOICE_FILTERS;

/** The filter named in the address, or none. */
export function invoiceFilter(value: string | string[] | undefined): InvoiceFilter | undefined {
  return typeof value === "string" && Object.hasOwn(INVOICE_FILTERS, value) ? (value as InvoiceFilter) : undefined;
}

/** True when every word typed is in one of the texts. Without words everything matches. */
export function matches(typed: string, ...texts: (string | null | undefined)[]): boolean {
  const all = texts.filter(Boolean).join(" ").toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
}

/** What happened to an invoice and to its payment, as one story. */
export function together(...parts: (FinanceHistoryEntry[] | undefined)[]): FinanceHistoryEntry[] {
  return parts.flatMap((part) => part ?? []).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type FinanceWork = {
  versions: Pick<RateCardVersion, "mayDecide">[];
  requests: Pick<RateRequest, "state" | "mayDecide">[];
  batches: PayoutBatch[];
  adjustments: Pick<PayAdjustment, "status" | "proposedByMe">[];
  credits: Pick<CreditNote, "status" | "requestedByMe">[];
  invoices: FinanceInvoice[];
  ready: Pick<ReadyToInvoice, "organizationName">[];
  problems: PaymentProblems;
  periods: PayPeriod[];
};

const FINANCE = "/dashboard/finance";

/**
 * Splits finance's work into what this person can do now and what only somebody else may decide, because the same
 * person never approves what they asked for, recorded or calculated.
 */
export function financeWork(work: FinanceWork): { mine: AttentionItem[]; others: { key: string; title: string; href: string }[] } {
  const mine: AttentionItem[] = [];
  const others: { key: string; title: string; href: string }[] = [];
  const add = (key: string, count: number, one: string, many: string, rest: Omit<AttentionItem, "key" | "title">) => {
    if (count > 0) mine.push({ key, title: `${count} ${count === 1 ? one : many}`, ...rest });
  };
  const wait = (key: string, count: number, one: string, many: string, href: string) => {
    if (count > 0) others.push({ key, title: `${count} ${count === 1 ? one : many}`, href });
  };
  const batchName = (batch: PayoutBatch) =>
    `${formatDateRange(batch.periodStartsOn, batch.periodEndsOn)}, ${formatMinor(batch.totalMinor, batch.currency)}`;
  const batchHref = (batches: PayoutBatch[]) => `${FINANCE}/payouts${batches.length === 1 ? `/${batches[0].id}` : ""}`;

  const openProblems = work.problems.problems.filter((problem) => problem.open).length;
  add("problems", openProblems, "payment problem", "payment problems", {
    detail: "Money that arrived twice, with the wrong amount, or came back.",
    href: `${FINANCE}/payment-problems`,
    action: "See problems",
  });
  add("events", work.problems.failedEvents.length, "payment update could not be processed", "payment updates could not be processed", {
    detail: "Until it goes through, an invoice may look unpaid.",
    href: `${FINANCE}/payment-problems#updates`,
    action: "Try again",
  });

  const undecided = work.batches.filter((batch) => batch.status === "CALCULATED");
  const toApprove = undecided.filter((batch) => !batch.calculatedByMe);
  add("batches", toApprove.length, "payout batch to approve", "payout batches to approve", {
    detail: toApprove.length === 1 ? batchName(toApprove[0]) : undefined,
    href: batchHref(toApprove),
    action: "Check and approve",
  });
  wait("batches", undecided.length - toApprove.length, "payout batch you calculated", "payout batches you calculated", `${FINANCE}/payouts`);
  const toPay = work.batches.filter(
    (batch) => batch.pendingCount > 0 && batch.status !== "CALCULATED" && batch.status !== "CANCELLED",
  );
  add("pay", toPay.length, "approved batch has coaches to pay", "approved batches have coaches to pay", {
    detail:
      toPay.length === 1
        ? `${toPay[0].pendingCount} of ${toPay[0].lineCount} not paid yet: ${batchName(toPay[0])} in total`
        : undefined,
    href: batchHref(toPay),
    action: "Record payments",
  });

  const payments = work.invoices.filter(INVOICE_FILTERS.approve.keep);
  const paymentsToApprove = payments.filter((row) => !row.payment?.recordedByMe).length;
  add("payments", paymentsToApprove, "club payment to approve", "club payments to approve", {
    detail: "Somebody else recorded it. Check that the money arrived.",
    href: `${FINANCE}/invoices?show=approve`,
    action: "Check payments",
  });
  wait("payments", payments.length - paymentsToApprove, "club payment you recorded", "club payments you recorded", `${FINANCE}/invoices?show=approve`);

  const proposed = work.adjustments.filter((row) => row.status === "PROPOSED");
  const adjustmentsToDecide = proposed.filter((row) => !row.proposedByMe).length;
  add("adjustments", adjustmentsToDecide, "pay correction to decide", "pay corrections to decide", {
    href: `${FINANCE}/adjustments?show=waiting`,
    action: "Decide",
  });
  wait("adjustments", proposed.length - adjustmentsToDecide, "pay correction you proposed", "pay corrections you proposed", `${FINANCE}/adjustments?show=waiting`);

  const asked = work.credits.filter((row) => row.status === "REQUESTED");
  const creditsToDecide = asked.filter((row) => !row.requestedByMe).length;
  add("credits", creditsToDecide, "credit to decide", "credits to decide", { href: `${FINANCE}/invoices#credits`, action: "Decide" });
  wait("credits", asked.length - creditsToDecide, "credit you asked for", "credits you asked for", `${FINANCE}/invoices#credits`);

  const rates = [...work.versions, ...work.requests.filter((row) => row.state === "AWAITING_RATE_APPROVAL")];
  const ratesToDecide = rates.filter((row) => row.mayDecide).length;
  add("rates", ratesToDecide, "rate change to decide", "rate changes to decide", { href: `${FINANCE}/approvals`, action: "Decide" });
  wait("rates", rates.length - ratesToDecide, "rate change you asked for", "rate changes you asked for", `${FINANCE}/approvals`);

  const closed = work.periods.filter((period) => period.status === "CLOSED");
  add("periods", closed.length, "pay period to lock", "pay periods to lock", {
    detail: closed.length === 1 ? formatDateRange(closed[0].startsOn, closed[0].endsOn) : "Coaches are paid once a period is locked.",
    href: `${FINANCE}/periods${closed.length === 1 ? `/${closed[0].id}` : ""}`,
    action: "Check totals",
  });
  add("ready", work.ready.length, "club is ready to invoice", "clubs are ready to invoice", {
    detail: work.ready.length === 1 ? work.ready[0].organizationName : "Approved hours that are on no invoice yet.",
    href: `${FINANCE}/invoices#ready`,
    action: "Issue invoices",
  });
  const late = work.invoices.filter(INVOICE_FILTERS.late.keep);
  add("late", late.length, "invoice is past due", "invoices are past due", {
    detail:
      late.length === 1 ? `${late[0].organizationName}, ${formatMinor(late[0].balanceCents, late[0].currency)} left to pay` : undefined,
    href: `${FINANCE}/invoices?show=late`,
    action: "See invoices",
  });
  add("unsent", work.invoices.filter(INVOICE_FILTERS.unsent.keep).length, "invoice was not sent", "invoices were not sent", {
    detail: "The payment provider did not accept it.",
    href: `${FINANCE}/invoices?show=unsent`,
    action: "Send again",
  });
  return { mine, others };
}
