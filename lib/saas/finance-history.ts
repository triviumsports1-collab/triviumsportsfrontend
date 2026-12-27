import type { FinanceHistoryEntry, PayoutBatch, PayPeriod } from "@/lib/api/types";
import { statusLabel } from "@/lib/saas/labels";
import { momentTimeText } from "@/lib/saas/payment-text";

/** The history of the records on a page, by record id. Empty when it could not be loaded. */
export type HistoryByRecord = Record<string, FinanceHistoryEntry[]>;

/** Words for what the audit log recorded. */
const ACTION_TEXT: Record<string, string> = {
  PAY_PERIOD_CLOSE: "Closed",
  PAY_PERIOD_LOCK: "Locked",
  PAY_ADJUSTMENT_PROPOSE: "Proposed",
  PAY_ADJUSTMENT_APPROVE: "Approved",
  PAY_ADJUSTMENT_REJECT: "Rejected",
  PAYOUT_BATCH_CALCULATE: "Calculated",
  PAYOUT_BATCH_APPROVE: "Approved",
  PAYOUT_BATCH_CANCEL: "Cancelled",
  EXPORT_DOWNLOADED: "CSV downloaded",
  PAYOUT_LINE_PAID: "Recorded as paid",
  PAYOUT_LINE_FAILED: "Recorded as failed",
  PAYOUT_LINE_RETURNED: "Recorded as returned",
  PAYOUT_LINE_VOIDED: "Undone, recorded by mistake",
  INVOICE_ISSUE: "Issued",
  INVOICE_SENT: "Sent to the payment provider",
  INVOICE_SEND_FAILED: "Not accepted by the payment provider",
  INVOICE_PAST_DUE: "Became past due",
  PAYROLL_SKIPPED_LEDGER: "Coach pay left to payout batches",
  PAYMENT_CREATED: "Payment page being opened",
  PAYMENT_CHECKOUT_OPENED: "Payment page opened",
  PAYMENT_PROCESSING: "On its way from the bank",
  PAYMENT_RECORDED: "Payment recorded",
  PAYMENT_RECORDED_FOR_APPROVAL: "Payment recorded, needs a second person",
  PAYMENT_APPROVED: "Payment approved",
  PAYMENT_REJECTED: "Payment not approved",
  PAYMENT_VOIDED: "Payment voided",
  PAYMENT_SUCCEEDED: "Payment received",
  PAYMENT_EXPIRED: "Payment page closed without paying",
  PAYMENT_FAILED: "Payment did not go through",
  PAYMENT_REFUNDED: "Payment refunded",
  PAYMENT_RETURNED: "Payment came back",
  CREDIT_NOTE_REQUEST: "Credit asked for",
  CREDIT_NOTE_APPROVE: "Credit approved",
  CREDIT_NOTE_REJECT: "Credit rejected",
  PAYMENT_PROBLEM_FOUND: "Found",
  PAYMENT_PROBLEM_RESOLVED: "Marked as dealt with",
};

export function actionText(action: string): string {
  return ACTION_TEXT[action] ?? statusLabel(action);
}

/** "you", an email, "the club" or "automatically". */
export function whoText(entry: Pick<FinanceHistoryEntry, "actor" | "actorKind" | "byMe">): string {
  if (entry.byMe) return "you";
  if (entry.actorKind === "SYSTEM") return "automatically";
  if (entry.actorKind === "CLUB") return "the club";
  if (entry.actorKind === "COACH") return "the coach";
  return entry.actor ?? "a removed account";
}

/** The last time one of these things happened. */
export function lastOf(entries: readonly FinanceHistoryEntry[] | undefined, ...actions: string[]): FinanceHistoryEntry | undefined {
  return entries?.findLast((entry) => actions.includes(entry.action));
}

/** " by ana@…" for a sentence, or "" when nobody is known. */
export function byText(entry: FinanceHistoryEntry | undefined, known?: boolean): string {
  if (!entry) return known ? " by you" : "";
  return entry.actorKind === "SYSTEM" ? " automatically" : ` by ${whoText(entry)}`;
}

export type StepState = "done" | "now" | "blocked" | "later" | "stopped";
export type Step = { label: string; state: StepState; note?: string };

function happened(at: string, entry: FinanceHistoryEntry | undefined, byMe = false): string {
  return `${momentTimeText(at)}${byText(entry, byMe)}`;
}

/** Where a pay period is: hours come in, it closes by itself, finance locks it, and coaches are paid. */
export function periodSteps(
  period: Pick<PayPeriod, "status" | "closesAt" | "closedAt" | "lockedAt">,
  history: readonly FinanceHistoryEntry[] | undefined,
  paidOut: boolean,
): Step[] {
  const closed = period.status !== "OPEN";
  const locked = period.status === "LOCKED";
  return [
    { label: "Hours come in", state: closed ? "done" : "now" },
    {
      label: "Closed",
      state: closed ? "done" : "later",
      note: period.closedAt
        ? happened(period.closedAt, lastOf(history, "PAY_PERIOD_CLOSE"))
        : closed
          ? undefined
          : `By itself, ${momentTimeText(period.closesAt)}`,
    },
    {
      label: "Locked by finance",
      state: locked ? "done" : closed ? "now" : "later",
      note: period.lockedAt
        ? happened(period.lockedAt, lastOf(history, "PAY_PERIOD_LOCK"))
        : closed
          ? "Check the totals, then lock it. This is final."
          : undefined,
    },
    { label: "Coaches paid", state: paidOut ? "done" : locked ? "now" : "later" },
  ];
}

/** Where a payout batch is, who took each step, and what holds up the next one. */
export function batchSteps(
  batch: Pick<
    PayoutBatch,
    | "status" | "calculatedAt" | "calculatedByMe" | "approvedAt" | "approvedByMe" | "cancelledAt" | "cancelReason" | "lineCount"
    | "pendingCount"
  >,
  history: readonly FinanceHistoryEntry[] | undefined,
): Step[] {
  const calculated: Step = {
    label: "Calculated",
    state: "done",
    note: happened(batch.calculatedAt, lastOf(history, "PAYOUT_BATCH_CALCULATE"), batch.calculatedByMe),
  };
  if (batch.status === "CANCELLED") {
    const when = batch.cancelledAt ? happened(batch.cancelledAt, lastOf(history, "PAYOUT_BATCH_CANCEL")) : "";
    return [calculated, { label: "Cancelled", state: "stopped", note: [when, batch.cancelReason].filter(Boolean).join(": ") }];
  }
  if (batch.status === "CALCULATED") {
    return [
      calculated,
      batch.calculatedByMe
        ? { label: "Second person approves", state: "blocked", note: "You calculated it, so another finance person has to approve it." }
        : { label: "Second person approves", state: "now", note: "You can approve it: somebody else calculated it." },
      { label: "Coaches paid", state: "later" },
    ];
  }
  const settled = batch.lineCount - batch.pendingCount;
  return [
    calculated,
    {
      label: "Second person approved",
      state: "done",
      note: batch.approvedAt ? happened(batch.approvedAt, lastOf(history, "PAYOUT_BATCH_APPROVE"), batch.approvedByMe) : undefined,
    },
    {
      label: "Coaches paid",
      state: batch.status === "PAID" ? "done" : "now",
      note: batch.pendingCount > 0 ? `${settled} of ${batch.lineCount} recorded` : undefined,
    },
  ];
}
