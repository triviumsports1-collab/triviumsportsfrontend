import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { PayoutsOff } from "@/components/saas/payouts-off";
import { StatusBadge } from "@/components/saas/status-badge";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { PayoutBatch } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor } from "@/lib/saas/money";
import { batchBadge } from "@/lib/saas/status";

export const metadata = pageMetadata("/dashboard/finance/payouts");

export const dynamic = "force-dynamic";

export default async function PayoutsPage() {
  const me = await requirePage("/dashboard/finance/payouts");
  if (me.features?.payPayouts !== true) {
    return (
      <DashboardPage title="Payouts">
        <PayoutsOff />
      </DashboardPage>
    );
  }
  const batches = await readJson<PayoutBatch[]>(await springFetch("/api/v1/payout-batches"));
  return (
    <DashboardPage title="Payouts" wide>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        One person calculates a batch from a locked pay period and another approves it. You then make the payments
        outside this system and record each one here. Nothing on this page moves money.
      </p>
      <Link
        href="/dashboard/finance/periods"
        className="inline-flex min-h-11 items-center self-start text-sm font-medium underline decoration-brand underline-offset-4"
      >
        Choose a pay period to calculate
      </Link>
      {batches.length === 0 ? (
        <EmptyState title="No payout batches yet" body="Lock a pay period, then calculate its first batch." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {batches.map((batch) => (
            <li key={batch.id} className="grid gap-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link
                  href={`/dashboard/finance/payouts/${batch.id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline decoration-brand underline-offset-4"
                >
                  {batch.periodStartsOn} → {batch.periodEndsOn} · {batch.currency} · run {batch.runNo}
                </Link>
                <span className="font-semibold tabular-nums">{formatMinor(batch.totalMinor, batch.currency)}</span>
              </div>
              <p className="text-ink-muted">
                <StatusBadge {...batchBadge(batch.status)} />
                {` · ${batch.lineCount} ${batch.lineCount === 1 ? "coach" : "coaches"}`}
                {batch.status !== "CALCULATED" && batch.pendingCount > 0 ? ` · ${batch.pendingCount} not paid yet` : ""}
                {batch.status === "CALCULATED" && !batch.calculatedByMe ? " · you can approve it" : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
