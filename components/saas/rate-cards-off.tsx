import { EmptyState } from "@/components/saas/empty-state";

/** Shown on rate card screens while trivium.rates.cards.enabled is off. */
export function RateCardsOff() {
  return (
    <EmptyState
      title="Rate cards are not switched on"
      body="Rate cards and rate approvals become available here once Trivium turns them on."
    />
  );
}
