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

export function coachLabel(row: { coachName: string | null; coachUserId: string }): string {
  return row.coachName ?? `Coach ${row.coachUserId.slice(0, 8)}…`;
}
