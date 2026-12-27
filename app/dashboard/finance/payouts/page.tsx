import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { PayoutsOff } from "@/components/saas/payouts-off";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PayoutBatch } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { momentText } from "@/lib/saas/payment-text";
import { batchBadge } from "@/lib/saas/status";
import { formatDateRange } from "@/lib/saas/time-format";
import { outlineButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance/payouts");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/payouts";

function nextStep(batch: PayoutBatch): string {
  if (batch.status === "CALCULATED") return batch.calculatedByMe ? "Another finance person approves it" : "You can approve it";
  if (batch.status === "CANCELLED") return "Nothing";
  return batch.pendingCount > 0 ? `${batch.pendingCount} of ${batch.lineCount} not paid yet` : "Nothing";
}

export default async function PayoutsPage({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/finance/payouts");
  if (me.features?.payPayouts !== true) {
    return (
      <DashboardPage title="Payouts">
        <PayoutsOff />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const loaded = await loadJson<PayoutBatch[]>("/api/v1/payout-batches");
  const all = loaded.ok ? loaded.data : [];
  const unfinished = all.filter((batch) => batch.status !== "CANCELLED" && (batch.status === "CALCULATED" || batch.pendingCount > 0));
  const show = params.show === "open" ? "open" : undefined;
  const slice = slicePage(show ? unfinished : all, params.page, 25);
  return (
    <DashboardPage
      title="Payouts"
      description="One person calculates a batch from a locked pay period and another approves it. You then make the payments outside this system and record each one here. Nothing on this page moves money."
      actions={
        <Link href="/dashboard/finance/periods" className={outlineButton}>
          Choose a pay period to calculate
        </Link>
      }
      wide
    >
      {!loaded.ok ? <LoadError what="the payout batches" status={loaded.status} /> : null}
      {all.length > 0 ? (
        <FilterLinks
          label="Which batches"
          links={[
            { href: PATH, label: "All", count: all.length, active: !show },
            { href: `${PATH}?show=open`, label: "Not finished", count: unfinished.length, active: show === "open" },
          ]}
        />
      ) : null}
      {loaded.ok && slice.total === 0 ? (
        <EmptyState
          title={show ? "Every batch is finished" : "No payout batches yet"}
          body={show ? "Nothing is waiting for approval or payment." : "Lock a pay period, then calculate its first batch."}
        />
      ) : null}
      {slice.items.length > 0 ? (
        <DataTable
          label="Payout batches"
          columns={[
            { label: "Pay period" },
            { label: "Status" },
            { label: "What is next" },
            { label: "Calculated" },
            { label: "Coaches", right: true },
            { label: "Total", right: true },
          ]}
        >
          {slice.items.map((batch) => (
            <tr key={batch.id} className="border-b border-line last:border-0">
              <td className="whitespace-nowrap px-4 py-2">
                <Link href={`${PATH}/${batch.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                  {formatDateRange(batch.periodStartsOn, batch.periodEndsOn)}, run {batch.runNo}
                </Link>
              </td>
              <td className="px-4 py-2">
                <StatusBadge {...batchBadge(batch.status)} />
              </td>
              <td className="whitespace-nowrap px-4 py-2 text-ink-muted">{nextStep(batch)}</td>
              <td className="whitespace-nowrap px-4 py-2 text-ink-muted">
                {momentText(batch.calculatedAt)}
                {batch.calculatedByMe ? " by you" : ""}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{batch.lineCount}</td>
              <td className="px-4 py-2 text-right font-semibold tabular-nums">{formatMinor(batch.totalMinor, batch.currency)}</td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      <Pager slice={slice} label="Pages of payout batches" href={(page) => withQuery(PATH, { show, page: page > 1 ? page : undefined })} />
    </DashboardPage>
  );
}
