import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { PayoutBatchActions } from "@/components/saas/payout-batch-actions";
import { PayoutLineActions } from "@/components/saas/payout-line-actions";
import { PayoutsOff } from "@/components/saas/payouts-off";
import { StatusBadge } from "@/components/saas/status-badge";
import { UnpaidClubWarning } from "@/components/saas/unpaid-club-warning";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { PayoutBatch } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor, formatSignedMinor } from "@/lib/saas/money";
import { METHOD_TEXT } from "@/lib/saas/payment-text";
import { coachLabel, lineStatusText } from "@/lib/saas/payout-text";
import { batchBadge } from "@/lib/saas/status";
import { formatDuration } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/finance/payouts/[batchId]");

export const dynamic = "force-dynamic";

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York" });
}

export default async function PayoutBatchPage({ params }: { params: Promise<{ batchId: string }> }) {
  const me = await requirePage("/dashboard/finance/payouts/[batchId]");
  if (me.features?.payPayouts !== true) {
    return (
      <DashboardPage title="Payout batch">
        <PayoutsOff />
      </DashboardPage>
    );
  }
  const { batchId } = await params;
  const response = await springFetch(`/api/v1/payout-batches/${encodeURIComponent(batchId)}`);
  if (response.status === 404 || response.status === 400) notFound();
  const batch = await readJson<PayoutBatch>(response);
  const payable = batch.status !== "CALCULATED" && batch.status !== "CANCELLED";
  // The API uses the same zone (the pay schedule's) to refuse future payment dates.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  return (
    <DashboardPage title={`Payout ${batch.periodStartsOn} → ${batch.periodEndsOn}`} wide>
      <div className="grid gap-1 text-sm">
        <p className="text-2xl font-semibold tabular-nums">{formatMinor(batch.totalMinor, batch.currency)}</p>
        <p className="text-ink-muted">
          <StatusBadge {...batchBadge(batch.status)} /> · {batch.currency} · run{" "}
          {batch.runNo} · calculated {day(batch.calculatedAt)}
          {batch.calculatedByMe ? " by you" : ""}
          {batch.approvedAt ? ` · approved ${day(batch.approvedAt)}${batch.approvedByMe ? " by you" : ""}` : ""}
          {batch.exportedAt ? ` · exported ${day(batch.exportedAt)}` : ""}
          {batch.cancelReason ? ` · reason: ${batch.cancelReason}` : ""}
        </p>
        <Link
          href={`/dashboard/finance/periods/${batch.payPeriodId}`}
          className="inline-flex min-h-11 items-center justify-self-start font-medium underline decoration-brand underline-offset-4"
        >
          Pay period and reconciliation
        </Link>
      </div>
      {batch.status !== "CANCELLED" && batch.unpaidClubWork ? (
        <UnpaidClubWarning work={batch.unpaidClubWork} currency={batch.currency} />
      ) : null}
      <PayoutBatchActions batch={batch} />
      {batch.held.length > 0 ? (
        <div role="note" className="rounded-2xl border border-line bg-white p-4 text-sm">
          <p className="font-medium">Held balances that are not in this batch</p>
          <ul className="mt-1 grid gap-1 text-ink-muted">
            {batch.held.map((held) => (
              <li key={held.coachUserId}>
                {coachLabel(held)}: {formatSignedMinor(held.amountMinor, held.currency)} from earlier periods
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
        {batch.lines.map((line) => (
          <li key={line.id} className="grid gap-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{coachLabel(line)}</span>
              <span className="font-semibold tabular-nums">{formatMinor(line.amountMinor, batch.currency)}</span>
            </div>
            <p className="text-ink-muted">
              <span className="font-semibold text-ink">
                {line.amountMinor === 0 ? "Nothing to pay" : lineStatusText(line)}
              </span>
              {line.minutes > 0 ? ` · ${formatDuration(line.minutes)}` : ""}
              {line.deductionsMinor < 0
                ? ` · includes corrections of ${formatSignedMinor(line.deductionsMinor, batch.currency)}`
                : ""}
              {line.paidAt && line.amountMinor > 0 ? ` · paid ${day(line.paidAt)}` : ""}
              {line.method ? ` · ${METHOD_TEXT[line.method].toLowerCase()}` : ""}
              {line.externalReference ? ` · ref ${line.externalReference}` : ""}
              {line.failureReason ? ` · ${line.failureReason}` : ""}
              {line.note ? ` · note: ${line.note}` : ""}
            </p>
            {payable ? (
              <PayoutLineActions
                batchId={batch.id}
                line={line}
                today={today}
                manualOn={me.features?.paymentsManual === true}
                onlineOn={me.features?.payoutsOnline === true}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </DashboardPage>
  );
}
