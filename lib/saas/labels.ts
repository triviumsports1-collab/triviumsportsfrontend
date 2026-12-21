/** Words people read instead of API enum values (RBAC plan UX-04). */
const LABELS: Record<string, string> = {
  ACTIVE: "Active",
  ENDED: "Ended",
  SCHEDULED: "Scheduled",
  CANCELLED: "Cancelled",
  DRAFT: "Draft",
  SUBMITTED: "Waiting for approval",
  APPROVED: "Approved",
  REJECTED: "Sent back",
  LOCKED: "Locked",
  DISPUTED: "Disputed",
  WITHDRAWN: "Withdrawn",
  PROPOSED: "Waiting for a second person",
  APPLIED: "Applied",
  ISSUED: "Sent",
  PAID: "Paid",
  PAST_DUE: "Past due",
  VOID: "Void",
  OPEN: "Open",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  UNVERIFIED: "Not verified",
  PENDING: "Verification pending",
  VERIFIED: "Verified",
  DISABLED: "Disabled",
};

export function statusLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const known = LABELS[value];
  if (known) return known;
  const words = value.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A person's name for lists: their profile name, else their email, else a plain word. Never an id. */
export function personLabel(name: string | null | undefined, email?: string | null, fallback = "Coach"): string {
  return name?.trim() || email?.trim() || fallback;
}
