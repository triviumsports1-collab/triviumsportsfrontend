import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { ReconciliationPanel } from "@/components/saas/reconciliation-panel";
import { LoadError } from "@/components/saas/load-error";
import { StatusBadge } from "@/components/saas/status-badge";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { LedgerEntry, PayPeriod, Reconciliation } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatRate, formatSignedMinor, totalsText } from "@/lib/saas/money";
import { periodBadge } from "@/lib/saas/status";
import { formatDuration } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/finance/periods/[periodId]");

export const dynamic = "force-dynamic";

const TYPE_TEXT: Record<LedgerEntry["entryType"], string> = {
  EARNING: "Earned",
  REVERSAL: "Reversed (reopened)",
  ADJUSTMENT: "Adjustment",
  CONVERSION_OUT: "Conversion out",
  CONVERSION_IN: "Conversion in",
};

export default async function PayPeriodPage({ params }: { params: Promise<{ periodId: string }> }) {
  const me = await requirePage("/dashboard/finance/periods/[periodId]");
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
        <StatusBadge {...periodBadge(period.status)} /> · total {totalsText(period.totals)} ·{" "}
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
        <DataTable label="Ledger entries" columns={[{ label: "Coach" }, { label: "Type" }, { label: "Work date" }, { label: "Time" }, { label: "Pay rate" }, { label: "Amount", right: true }, { label: "Entry" }]}>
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
            </DataTable>
      )}
    </DashboardPage>
  );
}
