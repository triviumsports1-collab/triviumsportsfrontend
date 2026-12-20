import { EmptyState } from "@/components/saas/empty-state";

/** Shown on payout screens while trivium.pay.payouts.enabled is off. */
export function PayoutsOff() {
  return (
    <EmptyState
      title="Payouts are not switched on"
      body="Payout batches and reconciliation become available here once Trivium turns payouts on."
    />
  );
}
