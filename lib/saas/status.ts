import type {
  CoachEarnings,
  CreditNote,
  InvitationStatus,
  PayAdjustment,
  PaymentStatus,
  PayoutLine,
  PayrollRun,
  PayoutBatchStatus,
  PayPeriodStatus,
  PlacementState,
  RateCardVersionStatus,
  ReadinessStatus,
} from "@/lib/api/types";
import { STATUS_LABEL as POST_STATUS_TEXT } from "@/lib/blog/format";
import type { PostStatus } from "@/lib/blog/types";
import { statusLabel } from "@/lib/saas/labels";
import { PAYMENT_STATUS_TEXT, type InvoiceTone } from "@/lib/saas/payment-text";
import { BATCH_STATUS_TEXT, lineStatusText } from "@/lib/saas/payout-text";

/**
 * How serious a status is. good: done, nothing to do. waiting: someone has to act. problem: something is wrong.
 * active: under way. quiet: over, or of no effect.
 */
export type Tone = "good" | "waiting" | "problem" | "active" | "quiet";
export type Badge = { label: string; tone: Tone };

const TONES: Record<string, Tone> = {
  ACTIVE: "good",
  APPROVED: "good",
  APPLIED: "good",
  PAID: "good",
  PUBLISHED: "good",
  VERIFIED: "good",
  SUBMITTED: "waiting",
  PROPOSED: "waiting",
  PENDING: "waiting",
  UNVERIFIED: "waiting",
  REJECTED: "problem",
  DISPUTED: "problem",
  PAST_DUE: "problem",
  ENDED: "quiet",
  CANCELLED: "quiet",
  WITHDRAWN: "quiet",
  VOID: "quiet",
  DISABLED: "quiet",
  CLOSED: "quiet",
};

/** Hours, corrections, invoices, jobs, clubs, accounts and enquiries: the same words as `statusLabel`. */
export function statusBadge(value: string | null | undefined): Badge {
  return { label: statusLabel(value), tone: TONES[value ?? ""] ?? "active" };
}

const LEAD: Record<string, Badge> = {
  NEW: { label: "New", tone: "waiting" },
  REVIEWING: { label: "Reviewing", tone: "active" },
  CLOSED: { label: "Closed", tone: "quiet" },
};

/** An enquiry from the public site. "New" is waiting for somebody to read it. */
export function leadBadge(status: string): Badge {
  return LEAD[status] ?? statusBadge(status);
}

const PLACEMENT: Record<PlacementState, Badge> = {
  SCHEDULED: { label: "Starts soon", tone: "active" },
  ACTIVE: { label: "Active", tone: "good" },
  PAUSED: { label: "Paused", tone: "waiting" },
  ENDING: { label: "Ending", tone: "active" },
  ENDED: { label: "Ended", tone: "quiet" },
};

export function placementBadge(state: PlacementState | null | undefined, status?: string | null): Badge {
  return PLACEMENT[state ?? (status === "ENDED" ? "ENDED" : "ACTIVE")];
}

const BATCH_TONE: Record<PayoutBatchStatus, Tone> = {
  CALCULATED: "waiting",
  APPROVED: "active",
  EXPORTED: "active",
  PARTIALLY_PAID: "active",
  PAID: "good",
  CANCELLED: "quiet",
};

export function batchBadge(status: PayoutBatchStatus): Badge {
  return { label: BATCH_STATUS_TEXT[status], tone: BATCH_TONE[status] };
}

/** One coach's payment in a batch, as finance reads it. */
export function payoutLineBadge(line: Pick<PayoutLine, "status" | "voided" | "onlineUnderWay" | "amountMinor">): Badge {
  if (line.amountMinor === 0) return { label: "Nothing to pay", tone: "quiet" };
  const label = lineStatusText(line);
  if (line.status === "PAID") return { label, tone: "good" };
  if (line.status === "CANCELLED") return { label, tone: "quiet" };
  if (line.status === "PENDING") return { label, tone: line.onlineUnderWay ? "active" : "waiting" };
  return { label, tone: "problem" };
}

const DECISION: Record<PayAdjustment["status"] | CreditNote["status"], Badge> = {
  PROPOSED: { label: "Waiting for approval", tone: "waiting" },
  REQUESTED: { label: "Waiting for approval", tone: "waiting" },
  APPROVED: { label: "Approved", tone: "good" },
  REJECTED: { label: "Rejected", tone: "quiet" },
};

/** Pay corrections and credits, which a second finance person decides. */
export function decisionBadge(status: PayAdjustment["status"] | CreditNote["status"]): Badge {
  return DECISION[status];
}

const RATE_VERSION_TONE: Record<RateCardVersionStatus, Tone> = {
  DRAFT: "quiet",
  PENDING_APPROVAL: "waiting",
  APPROVED: "good",
  REJECTED: "quiet",
  WITHDRAWN: "quiet",
};

export function rateVersionBadge(status: RateCardVersionStatus): Badge {
  return { label: statusLabel(status), tone: RATE_VERSION_TONE[status] };
}

const PAYMENT_TONE: Record<PaymentStatus, Tone> = {
  CREATED: "active",
  OPEN: "active",
  CLOSING: "active",
  PROCESSING: "active",
  AWAITING_APPROVAL: "waiting",
  SUCCEEDED: "good",
  EXPIRED: "quiet",
  FAILED: "problem",
  REJECTED: "quiet",
  RETURNED: "problem",
  VOIDED: "quiet",
};

export function paymentBadge(status: PaymentStatus): Badge {
  return { label: PAYMENT_STATUS_TEXT[status], tone: PAYMENT_TONE[status] };
}

/** Remittance rows are records. No status here means that this system moved money. */
const REMITTANCE: Record<PayrollRun["status"], Badge> = {
  PENDING: { label: "Recorded, pay outside the system", tone: "waiting" },
  PROCESSED: { label: "Recorded as processed (no money moved here)", tone: "good" },
  FAILED: { label: "Needs attention", tone: "problem" },
};

export function remittanceBadge(status: PayrollRun["status"]): Badge {
  return REMITTANCE[status];
}

const PAYOUT: Record<CoachEarnings["payouts"][number]["state"], Badge> = {
  PROCESSING: { label: "On its way", tone: "active" },
  PAID: { label: "Paid", tone: "good" },
  FAILED: { label: "Could not be paid, still owed to you", tone: "problem" },
  RETURNED: { label: "Came back to us, still owed to you", tone: "problem" },
};

/** One payment, as the coach reads it. A voided one was marked as paid by mistake: nothing was sent. */
export function payoutBadge(payout: Pick<CoachEarnings["payouts"][number], "state" | "voided">): Badge {
  return payout.voided ? { label: "Not sent yet, still owed to you", tone: "waiting" } : PAYOUT[payout.state];
}

const INVITATION: Record<InvitationStatus, Badge> = {
  AWAITING_APPROVAL: { label: "Waiting for approval", tone: "waiting" },
  // Open and waiting to be accepted, whatever happened to the email; the row says if it was not sent.
  SENDING: { label: "Pending", tone: "active" },
  SENT: { label: "Pending", tone: "active" },
  NOT_SENT: { label: "Pending", tone: "active" },
  EXPIRED: { label: "Expired", tone: "waiting" },
  ACCEPTED: { label: "Accepted", tone: "good" },
  CANCELLED: { label: "Revoked", tone: "quiet" },
};

export function invitationBadge(status: InvitationStatus): Badge {
  return INVITATION[status];
}

const READINESS: Record<ReadinessStatus | "UNKNOWN", Badge> = {
  PASS: { label: "Ready", tone: "good" },
  WARN: { label: "Check", tone: "waiting" },
  UNKNOWN: { label: "Not recorded", tone: "quiet" },
  BLOCK: { label: "Blocked", tone: "problem" },
};

export function readinessBadge(status: ReadinessStatus | "UNKNOWN"): Badge {
  return READINESS[status];
}

const PERIOD_TONE: Record<PayPeriodStatus, Tone> = { OPEN: "active", CLOSED: "waiting", LOCKED: "good" };

/** A closed period waits for finance to lock it, so it is not "over" the way a closed job is. */
export function periodBadge(status: PayPeriodStatus): Badge {
  return { label: statusLabel(status), tone: PERIOD_TONE[status] };
}

const POST_TONE: Record<PostStatus, Tone> = { DRAFT: "active", SCHEDULED: "waiting", PUBLISHED: "good", ARCHIVED: "quiet" };

/** A blog post. In the trash it no longer matters what it was. */
export function postBadge(status: PostStatus, deleted = false): Badge {
  return deleted ? { label: "In the trash", tone: "quiet" } : { label: POST_STATUS_TEXT[status], tone: POST_TONE[status] };
}

export const POST_IN_REVIEW: Badge = { label: "Waiting for review", tone: "waiting" };

/** `clubInvoiceState` picks the words; this only says how they look. */
export const INVOICE_TONE: Record<InvoiceTone, Tone> = {
  due: "waiting",
  late: "problem",
  waiting: "active",
  done: "good",
  quiet: "quiet",
};
