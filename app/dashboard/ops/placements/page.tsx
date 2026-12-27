import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { EndPlacementButton } from "@/components/saas/end-placement-button";
import { Pages } from "@/components/saas/invitation-list";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsPlacement, Organization, PageResponse } from "@/lib/api/types";
import { can, canOpen } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";
import { placementStateLabel } from "@/components/saas/placement-timeline";

export const dynamic = "force-dynamic";

type Show = "current" | "ended" | "all";

function showFilter(value: string | undefined): Show {
  return value === "ended" || value === "all" ? value : "current";
}

export default async function OpsPlacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; org?: string; show?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/placements");
  const canEnd = can(me, "placements.change");
  const canOpenOne = canOpen(me, "/dashboard/ops/placements/[id]");
  const params = await searchParams;
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0);
  const show = showFilter(params.show);
  const org = params.org && /^[0-9a-f-]{36}$/i.test(params.org) ? params.org : "";

  const query = new URLSearchParams({ page: String(page), size: "20" });
  if (org) query.set("organizationId", org);
  if (show === "current") query.set("current", "true");
  if (show === "ended") query.set("status", "ENDED");

  const [orgsRes, placementsRes] = await Promise.all([
    springFetch("/api/v1/organizations"),
    springFetch(`/api/v1/placements/search?${query.toString()}`),
  ]);
  if (!orgsRes.ok || !placementsRes.ok) {
    return (
      <DashboardPage title="Placements" wide>
        <LoadError what="placements" status={!placementsRes.ok ? placementsRes.status : orgsRes.status} />
      </DashboardPage>
    );
  }
  const orgs = await readJson<Organization[]>(orgsRes);
  const placements = await readJson<PageResponse<OpsPlacement>>(placementsRes);
  const names = new Map(orgs.map((club) => [club.id, club.name]));
  const href = (next: number) => {
    const link = new URLSearchParams({ page: String(next), show });
    if (org) link.set("org", org);
    return `/dashboard/ops/placements?${link.toString()}`;
  };

  return (
    <DashboardPage title="Placements" wide>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Where each coach works. Screening and stage changes stay on{" "}
        <Link href="/dashboard/ops/hiring" className="font-medium text-ink underline decoration-brand underline-offset-4">
          Hiring
        </Link>
        .
      </p>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-3">
        <label className="text-sm font-medium text-ink">
          Club
          <select name="org" defaultValue={org} className="mt-1 block min-h-11 rounded-xl border border-line bg-white px-3 text-sm">
            <option value="">All clubs</option>
            {orgs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">
          Show
          <select name="show" defaultValue={show} className="mt-1 block min-h-11 rounded-xl border border-line bg-white px-3 text-sm">
            <option value="current">Current and upcoming</option>
            <option value="ended">Ended</option>
            <option value="all">All</option>
          </select>
        </label>
        <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand">
          Apply
        </button>
      </form>
      {placements.content.length === 0 ? (
        <EmptyState
          title="No placements match"
          body="Place a coach from the Directory or from a hiring card. Change the filters to see ended placements."
        />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-white">
          <table className="min-w-full text-left text-sm">
            <caption className="sr-only">Placements</caption>
            <thead className="border-b border-line bg-canvas text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Club</th>
                <th scope="col" className="px-4 py-3 font-medium">Coach</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Dates</th>
                {canEnd ? <th scope="col" className="px-4 py-3 font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {placements.content.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">
                    <Link href={`/dashboard/ops/clubs/${row.organizationId}`} className="underline decoration-brand underline-offset-4">
                      {row.organizationName ?? names.get(row.organizationId) ?? "Club"}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {canOpenOne ? (
                      <Link href={`/dashboard/ops/placements/${row.id}`} className="font-medium text-ink underline decoration-brand underline-offset-4">
                        {personLabel(row.coachDisplayName, null, "No profile name")}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">{personLabel(row.coachDisplayName, null, "No profile name")}</span>
                    )}
                    {row.roleLabel ? <span className="block text-xs text-ink-muted">{row.roleLabel}</span> : null}
                    {row.coachEmail ? <span className="block text-xs text-ink-muted">{row.coachEmail}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-brand/20 px-2.5 py-1 text-xs font-semibold text-ink">
                      {placementStateLabel(row.state, row.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {row.startsOn ?? "—"} → {row.endsOn ?? "open"}
                  </td>
                  {canEnd ? (
                    <td className="px-4 py-3">
                      {row.status === "ACTIVE" ? <EndPlacementButton placementId={row.id} startsOn={row.startsOn} /> : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pages page={placements.page} size={placements.size} total={placements.totalElements} href={href} />
    </DashboardPage>
  );
}
