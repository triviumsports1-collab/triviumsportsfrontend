import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { PeriodLockButton } from "@/components/saas/period-lock-button";
import { HistoryMissing, RecordHistory } from "@/components/saas/record-history";
import { ReconciliationPanel } from "@/components/saas/reconciliation-panel";
import { SearchForm } from "@/components/saas/search-form";
import { StatusBadge } from "@/components/saas/status-badge";
import { Steps } from "@/components/saas/steps";
import { loadJson, readJson, requirePage, springFetch } from "@/lib/api/server";
import type { LedgerEntry, PayPeriod, Reconciliation } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { periodSteps } from "@/lib/saas/finance-history";
import { loadFinanceHistory } from "@/lib/saas/finance-history-load";
import { matches } from "@/lib/saas/finance-lists";
import { formatRate, formatSignedMinor, totalsText } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { periodBadge } from "@/lib/saas/status";
import { formatDate, formatDateRange, formatDuration } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance/periods/[periodId]");

export const dynamic = "force-dynamic";

const TYPE_TEXT: Record<LedgerEntry["entryType"], string> = {
  EARNING: "Earned",
  REVERSAL: "Reversed (reopened)",
  ADJUSTMENT: "Adjustment",
  CONVERSION_OUT: "Conversion out",
  CONVERSION_IN: "Conversion in",
};
const NO_NAME = "Coach without a profile name";
const PAGE_SIZE = 50;

type Props = { params: Promise<{ periodId: string }>; searchParams: Promise<{ q?: string; page?: string }> };

export default async function PayPeriodPage({ params, searchParams }: Props) {
  const me = await requirePage("/dashboard/finance/periods/[periodId]");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay period">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const { periodId } = await params;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const id = encodeURIComponent(periodId);
  const payouts = me.features?.payPayouts === true;
  const [periodRes, entries, reconciliation, history] = await Promise.all([
    springFetch(`/api/v1/finance/pay-periods/${id}`),
    loadJson<LedgerEntry[]>(`/api/v1/finance/pay-periods/${id}/entries`),
    payouts ? loadJson<Reconciliation>(`/api/v1/finance/reconciliation?periodId=${id}`) : null,
    loadFinanceHistory("PAY_PERIOD", [periodId]),
  ]);
  if (periodRes.status === 404) notFound();
  const period = await readJson<PayPeriod>(periodRes);
  const all = entries.ok ? entries.data : [];
  const slice = slicePage(
    all.filter((row) => matches(q, row.coachName ?? NO_NAME, row.reason)),
    query.page,
    PAGE_SIZE,
  );
  const label = formatDateRange(period.startsOn, period.endsOn);
  const path = `/dashboard/finance/periods/${period.id}`;
  const currencies = reconciliation?.ok ? reconciliation.data.currencies : [];
  const paidOut =
    period.status === "LOCKED" &&
    currencies.length > 0 &&
    currencies.every((row) => row.paidMinor > 0 && row.approvedUnpaidMinor === 0 && row.awaitingApprovalMinor === 0 && row.toCalculateMinor === 0);
  return (
    <DashboardPage
      title={`Pay period ${label}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge {...periodBadge(period.status)} />
          <span>
            Total <strong className="tabular-nums text-ink">{totalsText(period.totals)}</strong>
          </span>
        </span>
      }
      actions={
        period.status === "CLOSED" ? <PeriodLockButton periodId={period.id} label={label} total={totalsText(period.totals)} /> : null
      }
      wide
    >
      <Steps label="Where this pay period is" steps={periodSteps(period, history.of[period.id], paidOut)} />
      {history.failed ? <HistoryMissing /> : <RecordHistory entries={history.of[period.id]} />}
      {reconciliation?.ok ? <ReconciliationPanel data={reconciliation.data} /> : null}
      {reconciliation && !reconciliation.ok ? <LoadError what="the reconciliation" status={reconciliation.status} /> : null}
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Pay records</h2>
        {!entries.ok ? <LoadError what="the pay records" status={entries.status} /> : null}
        {all.length > PAGE_SIZE || q ? <SearchForm q={q} placeholder="Coach or reason" /> : null}
        {entries.ok && slice.total === 0 ? (
          <EmptyState
            title={q ? "No pay records match" : "No pay records"}
            body={q ? "Try another search." : "Nothing has been earned or adjusted in this period."}
          />
        ) : null}
        {slice.items.length > 0 ? (
          <DataTable
            label="Pay records"
            columns={[
              { label: "Coach" },
              { label: "Type" },
              { label: "Work date" },
              { label: "Time", right: true },
              { label: "Pay rate", right: true },
              { label: "Amount", right: true },
              { label: "Actions", hidden: true },
            ]}
          >
            {slice.items.map((row) => (
              <tr key={row.id} className="border-b border-line align-top last:border-0">
                <td className="px-4 py-3 font-medium">{row.coachName ?? NO_NAME}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap items-center gap-2">
                    {TYPE_TEXT[row.entryType]}
                    {row.adjustmentKind ? ` · ${row.adjustmentKind.toLowerCase()}` : ""}
                    {row.late ? <StatusBadge label="Late" tone="waiting" /> : null}
                  </span>
                  {row.reason ? <p className="mt-1 max-w-xs break-words text-xs text-ink-muted">{row.reason}</p> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{row.workDate ? formatDate(row.workDate) : "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                  {row.minutes === 0 ? "—" : `${row.minutes < 0 ? "−" : ""}${formatDuration(Math.abs(row.minutes))}`}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatRate(row.rateMinorPerHour, row.currency)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatSignedMinor(row.amountMinor, row.currency)}</td>
                <td className="px-4 py-1 text-right">
                  {row.timesheetId ? (
                    <Link
                      href={`/dashboard/finance/adjustments?timesheet=${row.timesheetId}`}
                      aria-label={`Correct: ${row.coachName ?? NO_NAME}${row.workDate ? `, ${formatDate(row.workDate)}` : ""}`}
                      className={`inline-flex min-h-11 items-center ${textLink}`}
                    >
                      Correct
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : null}
        <Pager slice={slice} label="Pages of pay records" href={(page) => withQuery(path, { q, page: page > 1 ? page : undefined })} />
      </section>
    </DashboardPage>
  );
}
