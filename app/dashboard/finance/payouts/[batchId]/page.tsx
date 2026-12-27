import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pager } from "@/components/saas/pager";
import { PayoutBatchActions } from "@/components/saas/payout-batch-actions";
import { PayoutLineActions } from "@/components/saas/payout-line-actions";
import { PayoutsOff } from "@/components/saas/payouts-off";
import { HistoryMissing, RecordHistory } from "@/components/saas/record-history";
import { SearchForm } from "@/components/saas/search-form";
import { StatusBadge } from "@/components/saas/status-badge";
import { Steps } from "@/components/saas/steps";
import { UnpaidClubWarning } from "@/components/saas/unpaid-club-warning";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { PayoutBatch } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { batchSteps } from "@/lib/saas/finance-history";
import { loadFinanceHistory } from "@/lib/saas/finance-history-load";
import { matches } from "@/lib/saas/finance-lists";
import { formatMinor, formatSignedMinor } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { booksToday, METHOD_TEXT, momentText } from "@/lib/saas/payment-text";
import { coachLabel } from "@/lib/saas/payout-text";
import { batchBadge, payoutLineBadge } from "@/lib/saas/status";
import { formatDateRange, formatDuration } from "@/lib/saas/time-format";
import { outlineButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance/payouts/[batchId]");

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

type Props = { params: Promise<{ batchId: string }>; searchParams: Promise<{ q?: string; page?: string }> };

export default async function PayoutBatchPage({ params, searchParams }: Props) {
  const me = await requirePage("/dashboard/finance/payouts/[batchId]");
  if (me.features?.payPayouts !== true) {
    return (
      <DashboardPage title="Payout batch">
        <PayoutsOff />
      </DashboardPage>
    );
  }
  const { batchId } = await params;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const response = await springFetch(`/api/v1/payout-batches/${encodeURIComponent(batchId)}`);
  if (response.status === 404 || response.status === 400) notFound();
  const batch = await readJson<PayoutBatch>(response);
  const slice = slicePage(
    batch.lines.filter((line) => matches(q, coachLabel(line), line.externalReference)),
    query.page,
    PAGE_SIZE,
  );
  const [history, lineHistory] = await Promise.all([
    loadFinanceHistory("PAYOUT_BATCH", [batch.id]),
    loadFinanceHistory("PAYOUT_LINE", slice.items.map((line) => line.id)),
  ]);
  const payable = batch.status !== "CALCULATED" && batch.status !== "CANCELLED";
  const path = `/dashboard/finance/payouts/${batch.id}`;
  return (
    <DashboardPage
      title={`Payout ${formatDateRange(batch.periodStartsOn, batch.periodEndsOn)}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <strong className="text-lg tabular-nums text-ink">{formatMinor(batch.totalMinor, batch.currency)}</strong>
          <StatusBadge {...batchBadge(batch.status)} />
          <span>
            {batch.currency}, run {batch.runNo}
            {batch.exportedAt ? ` · CSV first downloaded ${momentText(batch.exportedAt)}` : ""}
          </span>
        </span>
      }
      actions={
        <Link href={`/dashboard/finance/periods/${batch.payPeriodId}`} className={outlineButton}>
          Pay period and reconciliation
        </Link>
      }
      wide
    >
      <Steps label="Where this batch is" steps={batchSteps(batch, history.of[batch.id])} />
      {batch.status !== "CANCELLED" && batch.unpaidClubWork ? (
        <UnpaidClubWarning work={batch.unpaidClubWork} currency={batch.currency} />
      ) : null}
      <PayoutBatchActions batch={batch} />
      {history.failed || lineHistory.failed ? <HistoryMissing /> : null}
      <RecordHistory entries={history.of[batch.id]} />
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
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">
          Coaches <span className="font-normal tabular-nums text-ink-muted">{batch.lines.length}</span>
        </h2>
        {batch.lines.length > PAGE_SIZE || q ? <SearchForm q={q} placeholder="Coach or payment reference" /> : null}
        {slice.total === 0 ? <EmptyState title="No coaches match" body="Try another search." /> : null}
        {slice.items.length > 0 ? (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {slice.items.map((line) => (
              <li key={line.id} className="grid gap-2 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {coachLabel(line)}
                    <StatusBadge {...payoutLineBadge(line)} />
                  </span>
                  <span className="font-semibold tabular-nums">{formatMinor(line.amountMinor, batch.currency)}</span>
                </div>
                <p className="break-words text-ink-muted empty:hidden">
                  {[
                    line.minutes > 0 ? formatDuration(line.minutes) : null,
                    line.deductionsMinor < 0 ? `includes corrections of ${formatSignedMinor(line.deductionsMinor, batch.currency)}` : null,
                    line.paidAt && line.amountMinor > 0 ? `paid ${momentText(line.paidAt)}` : null,
                    line.method ? METHOD_TEXT[line.method].toLowerCase() : null,
                    line.externalReference ? `ref ${line.externalReference}` : null,
                    line.failureReason,
                    line.note ? `note: ${line.note}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="flex flex-wrap items-start gap-2 empty:hidden">
                  {payable ? (
                    <PayoutLineActions
                      batchId={batch.id}
                      line={line}
                      currency={batch.currency}
                      today={booksToday()}
                      manualOn={me.features?.paymentsManual === true}
                      onlineOn={me.features?.payoutsOnline === true}
                    />
                  ) : null}
                  <RecordHistory entries={lineHistory.of[line.id]} />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <Pager slice={slice} label="Pages of coaches" href={(page) => withQuery(path, { q, page: page > 1 ? page : undefined })} />
      </section>
    </DashboardPage>
  );
}
