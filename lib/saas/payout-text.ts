import type { PayoutBatchStatus, PayoutLineStatus } from "@/lib/api/types";

export const BATCH_STATUS_TEXT: Record<PayoutBatchStatus, string> = {
  CALCULATED: "Waiting for approval",
  APPROVED: "Approved, ready to pay",
  EXPORTED: "Exported, ready to pay",
  PARTIALLY_PAID: "Partly paid",
  PAID: "Paid",
  CANCELLED: "Cancelled",
};

export const LINE_STATUS_TEXT: Record<PayoutLineStatus, string> = {
  PENDING: "Not paid yet",
  PAID: "Paid",
  FAILED: "Failed, still owed",
  RETURNED: "Returned, still owed",
  CANCELLED: "Cancelled",
};

/** A returned payout that was recorded by mistake never left Trivium. */
export function lineStatusText(line: { status: PayoutLineStatus; voided: boolean; onlineUnderWay: boolean }): string {
  if (line.voided) return "Recorded by mistake, still owed";
  if (line.status === "PENDING" && line.onlineUnderWay) return "Online payment on its way";
  return LINE_STATUS_TEXT[line.status];
}

export function coachLabel(row: { coachName: string | null; coachUserId: string }): string {
  return row.coachName ?? "Coach without a profile name";
}
