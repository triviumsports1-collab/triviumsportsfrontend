import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { TalentPoolTable } from "@/components/saas/talent-pool-table";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Organization, PageResponse, RoleOption, TalentPoolEntry } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { outlineButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/talent-pool");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/ops/talent-pool";

/** Coaches with an account and no current or upcoming placement, longest waiting first. */
export default async function TalentPoolPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; club?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/talent-pool");
  if (me.features?.placementWorkflow !== true) {
    return (
      <DashboardPage title="Talent pool">
        <EmptyState title="Not switched on yet" body="The talent pool comes with the placement workflow." />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100) || undefined;
  const club = params.club && /^[0-9a-f-]{36}$/i.test(params.club) ? params.club : undefined;
  const [pool, clubs, roles] = await Promise.all([
    loadJson<PageResponse<TalentPoolEntry>>(
      // The API wants at least two letters.
      withQuery("/api/v1/placements/talent-pool", { page: apiPage(params.page), size: 20, q: q && q.length >= 2 ? q : undefined }),
    ),
    loadJson<Organization[]>("/api/v1/organizations"),
    loadJson<RoleOption[]>("/api/v1/lookups/placement-roles"),
  ]);
  const partFailed = [clubs, roles].find((part) => !part.ok);
  const clubList = clubs.ok ? clubs.data : [];
  const goal = clubList.find((item) => item.id === club);
  const slice = pool.ok ? serverSlice(pool.data) : null;
  return (
    <DashboardPage
      title="Talent pool"
      description={
        goal
          ? `Coaches without a club, the longest waiting first. Select who you want to place at ${goal.name}.`
          : "Coaches with an account and no current or upcoming club, the longest waiting first."
      }
      wide
    >
      {partFailed && !partFailed.ok ? <LoadError what="part of this page" status={partFailed.status} /> : null}
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-64 text-sm font-medium sm:max-w-md">
          Name or email
          <input
            key={q}
            type="search"
            name="q"
            defaultValue={q}
            minLength={2}
            maxLength={100}
            className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
          />
        </label>
        {club ? <input type="hidden" name="club" value={club} /> : null}
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      {!pool.ok ? <LoadError what="the talent pool" status={pool.status} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState title="Nobody is waiting" body={q ? "No waiting coach matches that search." : "Every active coach has a club."} />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <TalentPoolTable
            rows={slice.items}
            organizations={clubList}
            roles={roles.ok ? roles.data : []}
            initialClub={club}
            cardRates={me.features?.rateCards === true}
            records={me.features?.readinessRecords === true}
          />
          <Pager slice={slice} label="Pages of coaches" href={(page) => withQuery(PATH, { q, club, page: page > 1 ? page : undefined })} />
        </>
      ) : null}
    </DashboardPage>
  );
}
