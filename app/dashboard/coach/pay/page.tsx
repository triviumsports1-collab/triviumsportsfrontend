import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { failedStatus, readJson, requirePage, springFetch } from "@/lib/api/server";
import type { CoachEarnings, Timesheet } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { coachHoursBadge, newestFirst } from "@/lib/saas/coach-hours";
import { formatMinor, formatRate, formatSignedMinor } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { METHOD_TEXT } from "@/lib/saas/payment-text";
import { payoutBadge } from "@/lib/saas/status";
import { describeHours, formatDate, formatDateRange, formatDuration } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/coach/pay");

export const dynamic = "force-dynamic";

type Line = CoachEarnings["lines"][number];

type Period = CoachEarnings["periods"][number];

const PATH = "/dashboard/coach/pay";
const PAGE_SIZE = 25;
/** Pay periods are two weeks long: about three months in view, the rest folded away. */
const RECENT_PERIODS = 6;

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
  searchParams: Promise<{ period?: string | string[]; page?: string | string[] }>;
}) {
  const me = await requirePage("/dashboard/coach/pay");
  const { period, page } = await searchParams;
  const periodId = typeof period === "string" ? period : undefined;
  const [response, earningsRes] = await Promise.all([
    // The ledger may cover only some clubs (pilot). Hours it does not hold keep the statement they had.
    springFetch("/api/v1/me/timesheets"),
    me.features?.payLedger === true
      ? springFetch(`/api/v1/me/earnings${periodId ? `?periodId=${encodeURIComponent(periodId)}` : ""}`)
      : null,
  ]);
  const loadFailed = failedStatus(response);
  const rows = response.ok ? newestFirst(await readJson<Timesheet[]>(response)) : [];
  const posted = rows.filter((row) => row.status === "APPROVED" || row.status === "LOCKED");
  if (earningsRes && !earningsRes.ok) {
    return (
      <DashboardPage title="Pay">
        <LoadError what="your pay" status={earningsRes.status} />
      </DashboardPage>
    );
  }
  const earnings = earningsRes ? await readJson<CoachEarnings>(earningsRes) : null;
  if (earnings && (periodId || earnings.lines.length > 0)) {
    const inLedger = new Set(earnings.lines.map((line) => line.timesheetId));
    const others = periodId ? [] : posted.filter((row) => !inLedger.has(row.id));
    return <Earnings earnings={earnings} periodId={periodId} page={page} others={others} loadFailed={loadFailed} />;
  }
  return (
    <DashboardPage title="Pay" description="Hours your clubs approved. Trivium Sports pays you for them after the club has paid its invoice.">
      {loadFailed ? (
        <LoadError what="your approved hours" status={loadFailed} />
      ) : posted.length === 0 ? (
        <EmptyState title="No approved hours yet" body="Hours show here once a club has approved them." />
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
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="font-medium">{describeHours(row)}</span>
          <StatusBadge {...coachHoursBadge(row)} />
        </li>
      ))}
    </ul>
  );
}

function PeriodLinks({ label, periods, selected, withAll }: { label: string; periods: Period[]; selected?: Period; withAll: boolean }) {
  return (
    <FilterLinks
      label={label}
      links={[
        ...(withAll ? [{ href: PATH, label: "All", active: !selected }] : []),
        ...periods.map((period) => ({
          href: withQuery(PATH, { period: period.id }),
          label: `${formatDateRange(period.startsOn, period.endsOn)}${period.status === "LOCKED" ? " (final)" : ""}`,
          active: selected?.id === period.id,
        })),
      ]}
    />
  );
}

function Earnings({
  earnings,
  periodId,
  page,
  others,
  loadFailed,
}: {
  earnings: CoachEarnings;
  periodId?: string;
  page?: string | string[];
  others: Timesheet[];
  /** Set when the coach's other hours could not be loaded. */
  loadFailed: number | null;
}) {
  const selected = earnings.periods.find((period) => period.id === periodId);
  const older = earnings.periods.slice(RECENT_PERIODS);
  const slice = slicePage(earnings.lines, page, PAGE_SIZE);
  return (
    <DashboardPage
      title="Pay"
      description="What you earned from approved hours, before taxes and deductions. Each currency is shown on its own."
    >
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {earnings.periods.length > 0 ? (
        <div className="grid gap-2">
          <PeriodLinks label="Pay periods" periods={earnings.periods.slice(0, RECENT_PERIODS)} selected={selected} withAll />
          {older.length > 0 ? (
            <details open={selected ? older.includes(selected) : false}>
              <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">Earlier pay periods ({older.length})</summary>
              <PeriodLinks label="Earlier pay periods" periods={older} selected={selected} withAll={false} />
            </details>
          ) : null}
        </div>
      ) : null}
      <section aria-label="Total" className="rounded-2xl border border-line bg-white p-4">
        <p className="text-sm text-ink-muted">
          Earned, {selected ? formatDateRange(selected.startsOn, selected.endsOn) : "all pay periods"}
        </p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">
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
      {earnings.payouts.length > 0 ? (
        <section aria-labelledby="payments" className="grid gap-3">
          <h2 id="payments" className="text-lg font-semibold">
            Payments
          </h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {earnings.payouts.map((payout) => (
              <li key={payout.id} className="grid gap-1 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge {...payoutBadge(payout)} />
                  <span className="font-semibold tabular-nums">{formatMinor(payout.amountMinor, payout.currency)}</span>
                </div>
                <p className="text-ink-muted">
                  For {formatDateRange(payout.periodStartsOn, payout.periodEndsOn)}
                  {payout.state === "PAID" && !payout.voided ? paidText(payout) : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="pay-lines" className="grid gap-3">
        <h2 id="pay-lines" className="text-lg font-semibold">
          How the total adds up
        </h2>
        {earnings.lines.length === 0 ? (
          <EmptyState title="Nothing in this pay period" body="Approved hours and corrections show here." />
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {slice.items.map((line) => (
              <PayLine key={line.id} line={line} />
            ))}
          </ul>
        )}
        <Pager
          slice={slice}
          label="Pages of pay lines"
          href={(next) => withQuery(PATH, { period: periodId, page: next > 1 ? next : undefined })}
        />
      </section>
      {others.length > 0 ? (
        <section aria-labelledby="other-hours" className="grid gap-3">
          <h2 id="other-hours" className="text-lg font-semibold">
            Other approved hours
          </h2>
          <p className="text-sm text-ink-muted">These approved hours are not part of the total above.</p>
          <PostedHours rows={others} />
        </section>
      ) : null}
    </DashboardPage>
  );
}

function paidText(payout: CoachEarnings["payouts"][number]): string {
  return [
    payout.paidAt
      ? ` · paid ${new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium" }).format(new Date(payout.paidAt))}`
      : "",
    payout.method ? ` · ${METHOD_TEXT[payout.method]}` : "",
    payout.reference ? ` · ref ${payout.reference}` : "",
  ].join("");
}

function PayLine({ line }: { line: Line }) {
  return (
    <li className="grid gap-1 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{lineTitle(line)}</span>
        <span className="font-semibold tabular-nums">{formatSignedMinor(line.amountMinor, line.currency)}</span>
      </div>
      <p className="text-ink-muted">
        {[
          line.clubName,
          line.workDate ? `worked ${formatDate(line.workDate)}` : null,
          line.minutes !== 0 ? `${line.minutes < 0 ? "−" : ""}${formatDuration(Math.abs(line.minutes))}` : null,
          line.payRateMinorPerHour !== null ? formatRate(line.payRateMinorPerHour, line.currency) : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {line.reason && line.entryType !== "EARNING" ? <p className="text-ink-muted">{line.reason}</p> : null}
    </li>
  );
}
