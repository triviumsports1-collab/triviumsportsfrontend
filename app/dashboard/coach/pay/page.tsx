import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { CoachEarnings, Timesheet } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor, formatRate, formatSignedMinor } from "@/lib/saas/money";
import { formatDuration } from "@/lib/saas/time-format";
import { METHOD_TEXT } from "@/lib/saas/payment-text";
import { statusLabel } from "@/lib/saas/labels";

export const metadata = pageMetadata("/dashboard/coach/pay");

export const dynamic = "force-dynamic";

type Line = CoachEarnings["lines"][number];

const PAYOUT_TEXT: Record<CoachEarnings["payouts"][number]["state"], string> = {
  PROCESSING: "On its way",
  PAID: "Paid",
  FAILED: "Could not be paid, still owed to you",
  RETURNED: "Came back to us, still owed to you",
};

function lineTitle(line: Line): string {
  if (line.legacy) return "Paid before this statement started";
  if (line.entryType === "EARNING") return line.late ? "Approved hours (approved late)" : "Approved hours";
  if (line.entryType === "REVERSAL") return "Hours sent back for review";
  if (line.adjustmentKind === "RATE") return "Pay rate correction";
  if (line.adjustmentKind === "MINUTES") return "Hours correction";
  return "Adjustment";
}

export default async function CoachPayPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const me = await requirePage("/dashboard/coach/pay");
  // The ledger may cover only some clubs (pilot). Hours it does not hold keep the statement they had.
  const response = await springFetch("/api/v1/me/timesheets");
  let loadFailed: number | null = null;
  const rows = response.ok ? await readJson<Timesheet[]>(response) : [];
  loadFailed ??= failedStatus(response);
  const posted = rows.filter((row) => row.status === "APPROVED" || row.status === "LOCKED");
  if (me.features?.payLedger === true) {
    const { period } = await searchParams;
    const periodId = typeof period === "string" ? period : undefined;
    const earningsRes = await springFetch(
      `/api/v1/me/earnings${periodId ? `?periodId=${encodeURIComponent(periodId)}` : ""}`,
    );
    if (!earningsRes.ok) {
      return (
        <DashboardPage title="Pay statements">
          {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
          <p role="alert" className="text-sm">Your pay statement could not be loaded. Reload the page to try again.</p>
        </DashboardPage>
      );
    }
    const earnings = await readJson<CoachEarnings>(earningsRes);
    if (periodId || earnings.lines.length > 0) {
      const inLedger = new Set(earnings.lines.map((line) => line.timesheetId));
      const others = periodId ? [] : posted.filter((row) => !inLedger.has(row.id));
      return <Earnings earnings={earnings} periodId={periodId} others={others} loadFailed={loadFailed} />;
    }
  }
  return (
    <DashboardPage title="Pay statements">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm text-ink-muted">
        Approved hours become remittance lines after the club invoice is paid. Live payouts stay gated on the API.
      </p>
      {posted.length === 0 ? (
        <EmptyState title="No posted hours yet" body="Statements appear after a club approves your submitted hours." />
      ) : (
        <PostedHours rows={posted} />
      )}
    </DashboardPage>
  );
}

function PostedHours({ rows }: { rows: Timesheet[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => (
        <li key={row.id} className="flex justify-between px-4 py-3 text-sm">
          <span>
            {row.periodStart} → {row.periodEnd} · {statusLabel(row.status)}
          </span>
          <span className="tabular-nums font-medium">{row.minutesWorked} min</span>
        </li>
      ))}
    </ul>
  );
}

function Earnings({
  earnings,
  periodId,
  others,
  loadFailed,
}: {
  earnings: CoachEarnings;
  periodId?: string;
  others: Timesheet[];
  /** Set when the coach's other hours could not be loaded. */
  loadFailed: number | null;
}) {
  const selected = earnings.periods.find((period) => period.id === periodId);
  return (
    <DashboardPage title="Pay statements">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm leading-6 text-ink-muted">
        Gross pay before taxes and deductions, from hours your clubs approved. Each currency is shown on its own.
      </p>
      <section aria-label="Total" className="rounded-2xl border border-line bg-white p-4">
        <p className="text-sm text-ink-muted">
          {selected ? `Pay period ${selected.startsOn} → ${selected.endsOn}` : "All pay periods"}
        </p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">
          {earnings.totals.length === 0
            ? formatMinor(0, "USD")
            : earnings.totals.map((total) => formatMinor(total.amountMinor, total.currency)).join(" · ")}
        </p>
        {earnings.totals.some((total) => total.amountMinor < 0) ? (
          <p className="mt-2 text-sm">
            A negative balance is held for Trivium to review with you. Nothing is taken from your pay automatically.
          </p>
        ) : null}
      </section>
      {earnings.periods.length > 0 ? (
        <nav aria-label="Pay periods" className="flex flex-wrap gap-2">
          <PeriodLink href="/dashboard/coach/pay" active={!selected} label="All" />
          {earnings.periods.map((period) => (
            <PeriodLink
              key={period.id}
              href={`/dashboard/coach/pay?period=${period.id}`}
              active={selected?.id === period.id}
              label={`${period.startsOn} → ${period.endsOn}${period.status === "LOCKED" ? " · final" : ""}`}
            />
          ))}
        </nav>
      ) : null}
      {earnings.payouts.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Payments</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {earnings.payouts.map((payout) => (
              <li key={payout.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium">{payout.voided ? "Not sent yet, still owed to you" : PAYOUT_TEXT[payout.state]}</span>
                  <span className="text-ink-muted">
                    {` · ${payout.periodStartsOn} → ${payout.periodEndsOn}`}
                    {payout.state === "PAID" && payout.paidAt
                      ? ` · ${new Date(payout.paidAt).toLocaleDateString("en-US", { timeZone: "America/New_York" })}`
                      : ""}
                    {payout.state === "PAID" && payout.method ? ` · ${METHOD_TEXT[payout.method]}` : ""}
                    {payout.state === "PAID" && payout.reference ? ` · ref ${payout.reference}` : ""}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatMinor(payout.amountMinor, payout.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {earnings.lines.length === 0 ? (
        <EmptyState title="No pay lines yet" body="Lines appear when a club approves your submitted hours." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {earnings.lines.map((line) => (
            <li key={line.id} className="grid gap-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{lineTitle(line)}</span>
                <span className="tabular-nums font-semibold">{formatSignedMinor(line.amountMinor, line.currency)}</span>
              </div>
              <p className="text-ink-muted">
                {[
                  line.clubName,
                  line.workDate ? `worked ${line.workDate}` : null,
                  line.minutes !== 0
                    ? `${line.minutes < 0 ? "−" : ""}${formatDuration(Math.abs(line.minutes))}`
                    : null,
                  line.payRateMinorPerHour !== null ? formatRate(line.payRateMinorPerHour, line.currency) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {line.reason && line.entryType !== "EARNING" ? <p className="text-ink-muted">{line.reason}</p> : null}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Other approved hours</h2>
          <p className="text-sm text-ink-muted">These approved hours are not part of the total above.</p>
          <PostedHours rows={others} />
        </section>
      ) : null}
    </DashboardPage>
  );
}

function PeriodLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
          : "inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium"
      }
    >
      {label}
    </Link>
  );
}
