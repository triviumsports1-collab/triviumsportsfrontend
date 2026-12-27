"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { ReconciliationCurrency } from "@/lib/api/types";
import { calculatePayoutAction, type ActionResult } from "@/lib/saas/actions";
import { formatMinor, formatSignedMinor } from "@/lib/saas/money";
import { coachLabel } from "@/lib/saas/payout-text";
import { primaryButton } from "@/lib/ui-classes";

/** Calculates one batch for a locked period and currency. A second person approves it afterwards. */
export function PayoutCalculateForm({ periodId, row }: { periodId: string; row: ReconciliationCurrency }) {
  const router = useRouter();
  const [include, setInclude] = useState<string[]>([]);
  const [key, setKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(coachId: string, checked: boolean) {
    setInclude((current) => (checked ? [...current, coachId] : current.filter((id) => id !== coachId)));
    // A different request needs a different key.
    setKey(null);
  }

  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-canvas p-4 text-sm">
      <ProblemAlert detail={error} />
      {row.heldEarlier.length > 0 ? (
        <fieldset className="grid gap-1">
          <legend className="font-medium">Balances held from earlier periods</legend>
          <p className="text-ink-muted">
            These are left out unless you tick them. Taking an overpayment out of wages can need the coach&apos;s
            written consent. Tick a balance only once that is settled, or after a waiver adjustment.
          </p>
          {row.heldEarlier.map((held) => (
            <label key={held.coachUserId} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={include.includes(held.coachUserId)}
                onChange={(event) => toggle(held.coachUserId, event.currentTarget.checked)}
                className="h-5 w-5"
              />
              Include {coachLabel(held)}: {formatSignedMinor(held.amountMinor, held.currency)}
            </label>
          ))}
        </fieldset>
      ) : null}
      <p className="text-ink-muted">
        This only works out who gets what. Nobody is paid until another finance person has approved the batch.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          const idempotencyKey = key ?? crypto.randomUUID();
          setKey(idempotencyKey);
          setPending(true);
          setError(null);
          const result = await calculatePayoutAction({
            periodId,
            currency: row.currency,
            includeHeldForCoachIds: include,
            idempotencyKey,
          }).catch((): ActionResult => ({ ok: false }));
          setPending(false);
          if (!result.ok || !result.id) {
            setError(result.problem?.detail ?? "Could not calculate this batch");
            return;
          }
          router.push(`/dashboard/finance/payouts/${result.id}`);
        }}
        className={`${primaryButton} justify-self-start`}
      >
        {pending ? "Calculating…" : `Calculate ${row.currency} batch (${formatMinor(row.toCalculateMinor, row.currency)})`}
      </button>
    </div>
  );
}
