import { AdjustmentList } from "@/components/saas/adjustment-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { ProposeAdjustmentForm } from "@/components/saas/propose-adjustment-form";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PayAdjustment } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/ops/pay");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/ops/pay";

/** Operations propose pay corrections here; only Trivium finance approves them. */
export default async function OpsPayPage({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/ops/pay");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay corrections">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const loaded = await loadJson<PayAdjustment[]>("/api/v1/finance/adjustments");
  const all = loaded.ok ? loaded.data : [];
  const waiting = all.filter((row) => row.status === "PROPOSED");
  const show = params.show === "waiting" ? "waiting" : undefined;
  const slice = slicePage(show ? waiting : all, params.page, 25);
  return (
    <DashboardPage
      title="Pay corrections"
      description="For mistakes on hours that are already approved. Finance approves each correction, and the coach sees it with your reason."
      wide
    >
      <Disclosure label="Propose a correction" open={loaded.ok && all.length === 0}>
        <ProposeAdjustmentForm />
      </Disclosure>
      {!loaded.ok ? <LoadError what="the corrections" status={loaded.status} /> : null}
      {all.length > 0 ? (
        <FilterLinks
          label="Which corrections"
          links={[
            { href: PATH, label: "All", count: all.length, active: !show },
            { href: `${PATH}?show=waiting`, label: "Waiting for approval", count: waiting.length, active: show === "waiting" },
          ]}
        />
      ) : null}
      {loaded.ok && slice.items.length === 0 ? (
        <EmptyState
          title={show ? "Nothing is waiting" : "No corrections yet"}
          body={show ? "Finance has decided every correction." : "Proposed and decided corrections appear here."}
        />
      ) : null}
      {slice.items.length > 0 ? <AdjustmentList rows={slice.items} canDecide={false} /> : null}
      <Pager slice={slice} label="Pages of corrections" href={(page) => withQuery(PATH, { show, page: page > 1 ? page : undefined })} />
    </DashboardPage>
  );
}
