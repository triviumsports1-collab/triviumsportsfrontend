import { AttentionList } from "@/components/saas/attention-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { PageLink } from "@/components/saas/page-link";
import { SectionHeading } from "@/components/saas/section-heading";
import { StatCard } from "@/components/saas/stat-card";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage, type Loaded } from "@/lib/api/server";
import type {
  CreditNote,
  FinanceInvoice,
  PayAdjustment,
  PaymentProblems,
  PayoutBatch,
  PayPeriod,
  RateCardVersion,
  RateRequest,
  ReadyToInvoice,
} from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { financeWork, INVOICE_FILTERS } from "@/lib/saas/finance-lists";
import { formatMinor, totalsText } from "@/lib/saas/money";
import { momentTimeText } from "@/lib/saas/payment-text";
import { batchBadge } from "@/lib/saas/status";
import { formatDateRange } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance";
const LATEST = 5;
/** The API returns the latest this many invoices, so a count can be higher than what is seen here. */
const INVOICE_LIMIT = 200;

export default async function FinanceHomePage() {
  const { features } = await requirePage("/dashboard/finance");
  const ledger = features?.payLedger === true;
  const payouts = features?.payPayouts === true;
  const rateCards = features?.rateCards === true;
  const payments = features?.paymentsManual === true || features?.paymentsOnline === true;
  const load = <T,>(on: boolean, path: string): Promise<Loaded<T>> | null => (on ? loadJson<T>(path) : null);
  const [invoices, ready, problems, credits, periods, adjustments, batches, versions, requests] = await Promise.all([
    loadJson<FinanceInvoice[]>("/api/v1/finance/invoices"),
    load<ReadyToInvoice[]>(payments, "/api/v1/finance/invoices/ready"),
    load<PaymentProblems>(payments, "/api/v1/finance/payment-exceptions"),
    load<CreditNote[]>(features?.billingCreditNotes === true, "/api/v1/finance/credit-notes"),
    load<PayPeriod[]>(ledger, "/api/v1/finance/pay-periods"),
    load<PayAdjustment[]>(ledger, "/api/v1/finance/adjustments"),
    load<PayoutBatch[]>(payouts, "/api/v1/payout-batches"),
    load<RateCardVersion[]>(rateCards, "/api/v1/rate-cards/versions/pending"),
    load<RateRequest[]>(rateCards, "/api/v1/placements/rate-requests"),
  ]);
  const parts: (Loaded<unknown> | null)[] = [invoices, ready, problems, credits, periods, adjustments, batches, versions, requests];
  const broken = parts.find((part) => part?.ok === false);
  const failed = broken && !broken.ok ? broken.status : null;
  const rows = <T,>(part: Loaded<T[]> | null): T[] => (part?.ok ? part.data : []);
  const { mine, others } = financeWork({
    versions: rows(versions),
    requests: rows(requests),
    batches: rows(batches),
    adjustments: rows(adjustments),
    credits: rows(credits),
    invoices: rows(invoices),
    ready: rows(ready),
    periods: rows(periods),
    problems: problems?.ok ? problems.data : { problems: [], failedEvents: [] },
  });
  const count = (keep: (row: FinanceInvoice) => boolean) => {
    const all = rows(invoices);
    return `${all.filter(keep).length}${all.length >= INVOICE_LIMIT ? "+" : ""}`;
  };
  // A period stays open for a few days after its last day, so there can be two.
  const open = rows(periods).filter((period) => period.status === "OPEN").slice(0, 2);
  const latest = rows(batches).slice(0, LATEST);

  return (
    <DashboardPage title="Home" description={`What finance has to do today. As of ${momentTimeText(new Date().toISOString())}.`}>
      {failed ? <LoadError what="part of this page" status={failed} /> : null}
      <AttentionList items={mine} unsure={failed !== null} />
      {others.length > 0 ? (
        <section aria-labelledby="others" className="grid gap-3">
          <h2 id="others" className="text-lg font-semibold">
            Waiting for another finance person
          </h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white text-sm">
            {others.map((item) => (
              <li key={item.key} className="px-4 py-1">
                <PageLink href={item.href} className={`inline-flex min-h-11 items-center ${textLink}`}>
                  {item.title}
                </PageLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="grid gap-4 empty:hidden sm:grid-cols-2 lg:grid-cols-4">
        {invoices.ok ? (
          <>
            <StatCard label="Invoices not paid" value={count(INVOICE_FILTERS.owed.keep)} href={`${PATH}/invoices?show=owed`} />
            <StatCard label="Invoices past due" value={count(INVOICE_FILTERS.late.keep)} href={`${PATH}/invoices?show=late`} />
          </>
        ) : null}
        {open.map((period) => (
          <StatCard
            key={period.id}
            label="Coach pay, open period"
            value={totalsText(period.totals)}
            href={`${PATH}/periods/${period.id}`}
            note={<p className="text-sm text-ink-muted">{formatDateRange(period.startsOn, period.endsOn)}</p>}
          />
        ))}
      </div>
      {latest.length > 0 ? (
        <section aria-labelledby="latest-batches" className="grid gap-3">
          <SectionHeading id="latest-batches" text="Latest payout batches" href={`${PATH}/payouts`} link="All payouts" />
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {latest.map((batch) => (
              <li key={batch.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
                <PageLink href={`${PATH}/payouts/${batch.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                  {formatDateRange(batch.periodStartsOn, batch.periodEndsOn)}, run {batch.runNo}
                </PageLink>
                <span className="flex flex-wrap items-center gap-3">
                  <StatusBadge {...batchBadge(batch.status)} />
                  <span className="font-semibold tabular-nums">{formatMinor(batch.totalMinor, batch.currency)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </DashboardPage>
  );
}
