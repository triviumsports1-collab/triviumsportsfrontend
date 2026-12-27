import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { RateForm } from "@/components/saas/rate-form";
import { SearchForm } from "@/components/saas/search-form";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { OpsPlacement, Organization, PlacementRate } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { matches } from "@/lib/saas/finance-lists";
import { personLabel } from "@/lib/saas/labels";
import { formatRate } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { placementBadge } from "@/lib/saas/status";
import { formatDate, placementDates } from "@/lib/saas/time-format";
import { outlineButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/finance/rates");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/rates";

export default async function RatesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/finance/rates");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Placement rates">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const [clubs, placements] = await Promise.all([
    loadJson<Organization[]>("/api/v1/organizations"),
    loadJson<OpsPlacement[]>("/api/v1/placements"),
  ]);
  const needsApproval = me.features?.rateCards === true;
  const names = new Map(clubs.ok ? clubs.data.map((club) => [club.id, club.name]) : []);
  const clubName = (row: OpsPlacement) => row.organizationName ?? names.get(row.organizationId) ?? "Club";
  const all = placements.ok ? placements.data : [];
  // Each placement's rates are a request of their own, so only the ones on this page are loaded.
  const slice = slicePage(
    all.filter((row) => matches(q, clubName(row), row.coachDisplayName, row.coachEmail)),
    params.page,
    10,
  );
  const rates = await Promise.all(
    slice.items.map((placement) => loadJson<PlacementRate[]>(`/api/v1/placements/${placement.id}/rates`)),
  );
  return (
    <DashboardPage
      title="Placement rates"
      description={`Hours use the rate in force on the day their work started, and keep it once they are approved. Rates are never edited: a change is a new rate from a date.${needsApproval ? " Another finance person approves each change before it applies." : ""}`}
      actions={
        needsApproval ? (
          <Link href="/dashboard/finance/approvals" className={outlineButton}>
            Rates waiting for approval
          </Link>
        ) : null
      }
      wide
    >
      {!clubs.ok ? <LoadError what="the club names" status={clubs.status} /> : null}
      {!placements.ok ? <LoadError what="the placements" status={placements.status} /> : null}
      {all.length > 0 ? <SearchForm q={q} placeholder="Club, or coach name or email" /> : null}
      {placements.ok && slice.total === 0 ? (
        <EmptyState
          title={q ? "No placements match" : "No placements"}
          body={q ? "Try another search." : "Rates appear once coaches are placed at clubs."}
        />
      ) : null}
      {slice.items.length > 0 ? (
        <ul className="grid gap-3">
          {slice.items.map((placement, index) => {
            const loaded = rates[index];
            const coach = personLabel(placement.coachDisplayName, placement.coachEmail, "Coach without a profile name");
            return (
              <li key={placement.id} className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                      {coach}
                      <StatusBadge {...placementBadge(placement.state, placement.status)} />
                    </h2>
                    <p className="text-ink-muted">
                      {clubName(placement)} · {placementDates(placement)}
                    </p>
                  </div>
                  {placement.status === "ACTIVE" ? (
                    <RateForm
                      placementId={placement.id}
                      about={`${coach} at ${clubName(placement)}`}
                      startsOn={placement.startsOn}
                      needsApproval={needsApproval}
                    />
                  ) : null}
                </div>
                {!loaded.ok ? <LoadError what="this placement's rates" status={loaded.status} /> : null}
                {loaded.ok && loaded.data.length === 0 ? <p className="text-ink-muted">No rates yet.</p> : null}
                {loaded.ok && loaded.data.length > 0 ? (
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {loaded.data.map((rate) => (
                      <li key={rate.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            From {formatDate(rate.effectiveFrom)}
                            {rate.current ? <StatusBadge label="In force today" tone="good" /> : null}
                          </span>
                          <span className="block break-words text-ink-muted">{rate.reason}</span>
                        </span>
                        <span className="tabular-nums">
                          Coach {formatRate(rate.payMinorPerHour, rate.currency)} · Club {formatRate(rate.billMinorPerHour, rate.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <Pager slice={slice} label="Pages of placements" href={(page) => withQuery(PATH, { q, page: page > 1 ? page : undefined })} />
    </DashboardPage>
  );
}
