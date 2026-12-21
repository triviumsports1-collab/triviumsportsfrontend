import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { ReconciliationPanel } from "@/components/saas/reconciliation-panel";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import type { LedgerEntry, PayPeriod, Reconciliation } from "@/lib/api/types";
import { FINANCE_ROLES } from "@/lib/auth/roles";
import { formatRate, formatSignedMinor, totalsText } from "@/lib/saas/money";
import { formatDuration } from "@/lib/saas/time-format";
import { statusLabel } from "@/lib/saas/labels";

export const dynamic = "force-dynamic";

const TYPE_TEXT: Record<LedgerEntry["entryType"], string> = {
  EARNING: "Earned",
  REVERSAL: "Reversed (reopened)",
  ADJUSTMENT: "Adjustment",
  CONVERSION_OUT: "Conversion out",
  CONVERSION_IN: "Conversion in",
};

export default async function PayPeriodPage({ params }: { params: Promise<{ periodId: string }> }) {
  const me = await requireRoles(FINANCE_ROLES);
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay period">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const { periodId } = await params;
  const payouts = me.features?.payPayouts === true;
  const [periodRes, entriesRes, reconciliationRes] = await Promise.all([
    springFetch(`/api/v1/finance/pay-periods/${encodeURIComponent(periodId)}`),
    springFetch(`/api/v1/finance/pay-periods/${encodeURIComponent(periodId)}/entries`),
    payouts ? springFetch(`/api/v1/finance/reconciliation?periodId=${encodeURIComponent(periodId)}`) : null,
  ]);
  if (periodRes.status === 404) notFound();
  const period = await readJson<PayPeriod>(periodRes);
  let loadFailed: number | null = null;
  const entries = entriesRes.ok ? await readJson<LedgerEntry[]>(entriesRes) : [];
  loadFailed ??= failedStatus(entriesRes);
  const reconciliation = reconciliationRes?.ok ? await readJson<Reconciliation>(reconciliationRes) : null;
  loadFailed ??= failedStatus(reconciliationRes);
  return (
    <DashboardPage title={`Pay period ${period.startsOn} → ${period.endsOn}`} wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm text-ink-muted">
        <span className="font-semibold text-ink">{statusLabel(period.status)}</span> · total {totalsText(period.totals)} ·{" "}
        <Link href="/dashboard/finance/periods" className="underline decoration-brand underline-offset-4">
          All periods
        </Link>
      </p>
      {reconciliation ? <ReconciliationPanel data={reconciliation} /> : null}
      {payouts && !reconciliation ? (
        <p role="alert" className="text-sm">
          The reconciliation could not be loaded. Reload the page to try again.
        </p>
      ) : null}
      {entries.length === 0 ? (
        <EmptyState title="No ledger rows" body="Nothing has been earned or adjusted in this period." />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Coach</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Work date</th>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Pay rate</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Entry</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => (
                <tr key={row.id} className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-3 font-medium">{row.coachName ?? "Coach without a profile name"}</td>
                  <td className="px-4 py-3">
                    {TYPE_TEXT[row.entryType]}
                    {row.adjustmentKind ? ` · ${row.adjustmentKind.toLowerCase()}` : ""}
                    {row.late ? (
                      <span className="ml-2 inline-flex rounded-full border border-line px-2 py-0.5 text-xs font-semibold">
                        Late
                      </span>
                    ) : null}
                    {row.reason ? <p className="mt-1 max-w-xs text-xs text-ink-muted">{row.reason}</p> : null}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{row.workDate ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.minutes === 0 ? "—" : `${row.minutes < 0 ? "−" : ""}${formatDuration(Math.abs(row.minutes))}`}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatRate(row.rateMinorPerHour, row.currency)}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {formatSignedMinor(row.amountMinor, row.currency)}
                  </td>
                  <td className="px-4 py-3">
                    {row.timesheetId ? (
                      <Link
                        href={`/dashboard/finance/adjustments?timesheet=${row.timesheetId}`}
                        className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-brand underline-offset-4"
                      >
                        Correct
                      </Link>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardPage>
  );
}
