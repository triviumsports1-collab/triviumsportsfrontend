import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { EndPlacementButton } from "@/components/saas/end-placement-button";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { OpsPlacement, Organization, PageResponse } from "@/lib/api/types";
import { can, canOpen, pageMetadata } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { placementBadge } from "@/lib/saas/status";
import { placementDates } from "@/lib/saas/time-format";
import { outlineButton, primaryButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/placements");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/ops/placements";
const SHOW = [
  { value: undefined, label: "Current and upcoming" },
  { value: "ended", label: "Ended" },
  { value: "all", label: "All" },
] as const;

export default async function OpsPlacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; org?: string; show?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/placements");
  const canEnd = can(me, "placements.change");
  const canOpenOne = canOpen(me, "/dashboard/ops/placements/[id]");
  const params = await searchParams;
  const show = params.show === "ended" || params.show === "all" ? params.show : undefined;
  const org = params.org && /^[0-9a-f-]{36}$/i.test(params.org) ? params.org : undefined;
  const [clubs, placements] = await Promise.all([
    loadJson<Organization[]>("/api/v1/organizations"),
    loadJson<PageResponse<OpsPlacement>>(
      withQuery("/api/v1/placements/search", {
        page: apiPage(params.page),
        size: 25,
        organizationId: org,
        current: show ? undefined : "true",
        status: show === "ended" ? "ENDED" : undefined,
      }),
    ),
  ]);
  const clubList = clubs.ok ? clubs.data : [];
  const slice = placements.ok ? serverSlice(placements.data) : null;

  return (
    <DashboardPage
      title="Placements"
      description="Which coach works at which club, and from when."
      actions={
        canOpen(me, "/dashboard/ops/talent-pool") ? (
          <Link href="/dashboard/ops/talent-pool" className={primaryButton}>
            Place coaches
          </Link>
        ) : null
      }
      wide
    >
      {!clubs.ok ? <LoadError what="the clubs" status={clubs.status} /> : null}
      <FilterLinks
        label="Which placements"
        links={SHOW.map(({ value, label }) => ({ href: withQuery(PATH, { org, show: value }), label, active: show === value }))}
      />
      {clubList.length > 0 ? (
        <form method="get" className="flex flex-wrap items-end gap-3">
          {show ? <input type="hidden" name="show" value={show} /> : null}
          <label className="min-w-0 max-w-full text-sm font-medium">
            Club
            <select name="org" key={org} defaultValue={org} className="mt-1 block min-h-11 w-full max-w-full rounded-xl border border-line bg-white px-3">
              <option value="">All clubs</option>
              {clubList.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={outlineButton}>
            Show
          </button>
        </form>
      ) : null}
      {!placements.ok ? <LoadError what="the placements" status={placements.status} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState
          title="No placements match"
          body={
            show || org
              ? "Try another club, or show all placements."
              : "Place a coach from the talent pool, the directory or their hiring card."
          }
        />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <DataTable
            label="Placements"
            columns={[
              { label: "Coach" },
              { label: "Club" },
              { label: "Status" },
              { label: "Dates" },
              ...(canEnd ? [{ label: "Actions", hidden: true }] : []),
            ]}
          >
            {slice.items.map((row) => {
              const name = personLabel(row.coachDisplayName, row.coachEmail, "Coach without a profile name");
              const club = row.organizationName ?? "Club";
              return (
                <tr key={row.id} className="border-b border-line last:border-0 hover:bg-canvas">
                  <td className="px-4 py-2">
                    {canOpenOne ? (
                      <Link href={`${PATH}/${row.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                        {name}
                      </Link>
                    ) : (
                      <span className="font-medium">{name}</span>
                    )}
                    {row.roleLabel ? <span className="block text-ink-muted">{row.roleLabel}</span> : null}
                  </td>
                  <td className="px-4 py-2">
                    <Link href={`/dashboard/ops/clubs/${row.organizationId}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                      {club}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge {...placementBadge(row.state, row.status)} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-ink-muted">{placementDates(row)}</td>
                  {canEnd ? (
                    <td className="px-4 py-2 text-right">
                      {row.status === "ACTIVE" ? (
                        <EndPlacementButton placementId={row.id} startsOn={row.startsOn} about={`${name} at ${club}`} />
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </DataTable>
          <Pager slice={slice} label="Pages of placements" href={(page) => withQuery(PATH, { org, show, page: page > 1 ? page : undefined })} />
        </>
      ) : null}
    </DashboardPage>
  );
}
