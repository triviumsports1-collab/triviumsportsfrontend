import { EmptyState } from "@/components/saas/empty-state";

/** Shown on pay ledger screens while trivium.pay.ledger.enabled is off. */
export function LedgerOff() {
  return (
    <EmptyState
      title="The pay ledger is not switched on"
      body="Rates, pay periods and adjustments become available here once Trivium turns the pay ledger on."
    />
  );
}
