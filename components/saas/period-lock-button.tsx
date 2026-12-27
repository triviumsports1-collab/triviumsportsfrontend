"use client";

import { ConfirmAction, outcomeOf } from "@/components/saas/decide";
import { lockPayPeriodAction } from "@/lib/saas/actions";

/** Locks a closed pay period. Locking cannot be undone, so the person types a word first. */
export function PeriodLockButton({ periodId, label, total, quiet }: { periodId: string; label: string; total: string; quiet?: boolean }) {
  return (
    <ConfirmAction
      label="Lock period"
      about={label}
      title="Lock this pay period for good?"
      typeWord="LOCK"
      quiet={quiet}
      done="Pay period locked. You can calculate its payouts now."
      run={async () => outcomeOf(await lockPayPeriodAction(periodId))}
    >
      <p>
        This freezes every pay record in it, <strong className="text-ink">{total}</strong> in total. It cannot be unlocked: later
        fixes go into an open period as adjustments.
      </p>
      <p>Payouts for this period can be calculated afterwards. No money moves now.</p>
    </ConfirmAction>
  );
}
