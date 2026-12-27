import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { PeriodLockButton } from "@/components/saas/period-lock-button";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { PayPeriod } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { totalsText } from "@/lib/saas/money";

export const metadata = pageMetadata("/dashboard/finance/periods");

export const dynamic = "force-dynamic";

const STATUS_TEXT: Record<PayPeriod["status"], string> = {
  OPEN: "Open",
  CLOSED: "Closed, ready to lock",
  LOCKED: "Locked",
};

function when(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export default async function PayPeriodsPage() {
  const me = await requirePage("/dashboard/finance/periods");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay periods">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const response = await springFetch("/api/v1/finance/pay-periods");
  let loadFailed: number | null = null;
  const periods = response.ok ? await readJson<PayPeriod[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Pay periods" wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Approved hours are recorded in the period their work started. A period closes at the club approval deadline;
        hours approved later go into the current period, marked late. Locking is final.
      </p>
      {periods.length === 0 ? (
        <EmptyState title="No pay periods yet" body="The first period appears when hours are approved." />
      ) : (
        <ul className="grid gap-3">
          {periods.map((period) => {
            const label = `${period.startsOn} → ${period.endsOn}`;
            return (
              <li key={period.id} className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link
                    href={`/dashboard/finance/periods/${period.id}`}
                    className="font-semibold text-ink underline decoration-brand underline-offset-4"
                  >
                    {label}
                  </Link>
                  <span className="tabular-nums font-semibold">{totalsText(period.totals)}</span>
                </div>
                <p className="text-ink-muted">
                  <span className="font-semibold text-ink">{STATUS_TEXT[period.status]}</span>
                  {" · "}
                  {period.totals.reduce((sum, total) => sum + total.entries, 0)} ledger rows
                  {period.status === "OPEN" ? ` · closes ${when(period.closesAt, period.timeZone)}` : ""}
                  {period.lockedAt ? ` · locked ${new Date(period.lockedAt).toLocaleDateString("en-US")}` : ""}
                </p>
                {period.status === "CLOSED" ? <PeriodLockButton periodId={period.id} label={label} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardPage>
  );
}
