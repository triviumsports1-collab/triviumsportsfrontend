import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { PeriodLockButton } from "@/components/saas/period-lock-button";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PayPeriod } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { totalsText } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { momentText } from "@/lib/saas/payment-text";
import { periodBadge } from "@/lib/saas/status";
import { formatDateRange, formatInZone } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance/periods");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/periods";

function nextStep(period: PayPeriod): string {
  if (period.status === "OPEN") return `Closes ${formatInZone(period.closesAt, period.timeZone)}`;
  if (period.status === "CLOSED") return "Ready to lock";
  return period.lockedAt ? `Locked ${momentText(period.lockedAt)}` : "Locked";
}

export default async function PayPeriodsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requirePage("/dashboard/finance/periods");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay periods">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const { page } = await searchParams;
  const periods = await loadJson<PayPeriod[]>("/api/v1/finance/pay-periods");
  const slice = slicePage(periods.ok ? periods.data : [], page, 25);
  return (
    <DashboardPage
      title="Pay periods"
      description="Approved hours are recorded in the period their work started. A period closes by itself at the club approval deadline; hours approved later go into the current period, marked late. Finance then checks the totals and locks it, which freezes its records for good."
      wide
    >
      {!periods.ok ? <LoadError what="the pay periods" status={periods.status} /> : null}
      {periods.ok && slice.total === 0 ? (
        <EmptyState title="No pay periods yet" body="The first period appears when hours are approved." />
      ) : null}
      {slice.items.length > 0 ? (
        <DataTable
          label="Pay periods"
          columns={[
            { label: "Period" },
            { label: "Status" },
            { label: "What is next" },
            { label: "Entries", right: true },
            { label: "Coach pay", right: true },
            { label: "Actions", hidden: true },
          ]}
        >
          {slice.items.map((period) => {
            const label = formatDateRange(period.startsOn, period.endsOn);
            return (
              <tr key={period.id} className="border-b border-line last:border-0">
                <td className="whitespace-nowrap px-4 py-2">
                  <Link href={`${PATH}/${period.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                    {label}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  <StatusBadge {...periodBadge(period.status)} />
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-ink-muted">{nextStep(period)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{period.totals.reduce((sum, total) => sum + total.entries, 0)}</td>
                <td className="whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums">{totalsText(period.totals)}</td>
                <td className="px-4 py-2 text-right">
                  {period.status === "CLOSED" ? (
                    <PeriodLockButton periodId={period.id} label={label} total={totalsText(period.totals)} quiet />
                  ) : null}
                </td>
              </tr>
            );
          })}
        </DataTable>
      ) : null}
      <Pager slice={slice} label="Pages of pay periods" href={(next) => withQuery(PATH, { page: next > 1 ? next : undefined })} />
    </DashboardPage>
  );
}
