import { AdjustmentList } from "@/components/saas/adjustment-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { ProposeAdjustmentForm } from "@/components/saas/propose-adjustment-form";
import { HistoryMissing } from "@/components/saas/record-history";
import { SearchForm } from "@/components/saas/search-form";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PayAdjustment } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { loadFinanceHistory } from "@/lib/saas/finance-history-load";
import { matches } from "@/lib/saas/finance-lists";
import { slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/finance/adjustments");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/adjustments";
type Params = { timesheet?: string | string[]; show?: string; q?: string; page?: string };

export default async function AdjustmentsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const me = await requirePage("/dashboard/finance/adjustments");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Adjustments">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const timesheet = typeof params.timesheet === "string" ? params.timesheet : undefined;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const show = params.show === "waiting" || params.show === "decided" ? params.show : undefined;
  const loaded = await loadJson<PayAdjustment[]>("/api/v1/finance/adjustments");
  const all = loaded.ok ? loaded.data : [];
  const found = all.filter((row) => matches(q, row.coachName, row.reason));
  const waiting = found.filter((row) => row.status === "PROPOSED");
  const decided = found.filter((row) => row.status !== "PROPOSED");
  // Without a filter, what has to be decided comes first.
  const rows = show === "waiting" ? waiting : show === "decided" ? decided : [...waiting, ...decided];
  const slice = slicePage(rows, params.page, 25);
  const history = await loadFinanceHistory("PAY_ADJUSTMENT", slice.items.map((row) => row.id));
  return (
    <DashboardPage
      title="Adjustments"
      description="A correction never changes a recorded entry. It is a new line in the current open period, worked out from the pay ledger, and counts once a second finance person approves it. A negative balance is held for finance to decide; nothing is deducted automatically."
      wide
    >
      <Disclosure label="Propose a correction" open={timesheet !== undefined || (loaded.ok && all.length === 0)}>
        <ProposeAdjustmentForm defaultTimesheetId={timesheet} />
      </Disclosure>
      {!loaded.ok ? <LoadError what="the corrections" status={loaded.status} /> : null}
      {all.length > 0 ? (
        <>
          <SearchForm q={q} placeholder="Coach or reason" keep={{ show }} />
          <FilterLinks
            label="Which corrections"
            links={[
              { href: withQuery(PATH, { q }), label: "All", count: found.length, active: !show },
              { href: withQuery(PATH, { q, show: "waiting" }), label: "Waiting for approval", count: waiting.length, active: show === "waiting" },
              { href: withQuery(PATH, { q, show: "decided" }), label: "Decided", count: decided.length, active: show === "decided" },
            ]}
          />
        </>
      ) : null}
      {history.failed ? <HistoryMissing /> : null}
      {loaded.ok && slice.total === 0 ? (
        <EmptyState
          title={all.length === 0 ? "No corrections yet" : show === "waiting" && !q ? "Nothing is waiting" : "No corrections match"}
          body={all.length === 0 ? "Proposed and decided corrections appear here." : "Try another search or filter."}
        />
      ) : null}
      {slice.items.length > 0 ? <AdjustmentList rows={slice.items} canDecide history={history.of} /> : null}
      <Pager
        slice={slice}
        label="Pages of corrections"
        href={(page) => withQuery(PATH, { q, show, page: page > 1 ? page : undefined })}
      />
    </DashboardPage>
  );
}
