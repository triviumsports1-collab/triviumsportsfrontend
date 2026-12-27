import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import { LoadError } from "@/components/saas/load-error";
import { TalentPoolTable } from "@/components/saas/talent-pool-table";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { Organization, PageResponse, RoleOption, TalentPoolEntry } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops/talent-pool");

export const dynamic = "force-dynamic";

/** Coaches with an account and no current or upcoming placement, longest waiting first. */
export default async function TalentPoolPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; club?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/talent-pool");
  if (me.features?.placementWorkflow !== true) {
    return (
      <DashboardPage title="Talent Pool">
        <EmptyState title="Not switched on yet" body="The Talent Pool comes with the placement workflow." />
      </DashboardPage>
    );
  }
  const params = await searchParams;
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0);
  const q = (params.q ?? "").trim().slice(0, 100);
  const club = params.club && /^[0-9a-f-]{36}$/i.test(params.club) ? params.club : undefined;
  const query = new URLSearchParams({ page: String(page), size: "20" });
  if (q.length >= 2) query.set("q", q);
  const [poolRes, orgsRes, rolesRes] = await Promise.all([
    springFetch(`/api/v1/placements/talent-pool?${query.toString()}`),
    springFetch("/api/v1/organizations"),
    springFetch("/api/v1/lookups/placement-roles"),
  ]);
  if (!poolRes.ok) {
    return (
      <DashboardPage title="Talent Pool" wide>
        <LoadError what="the Talent Pool" status={poolRes.status} />
      </DashboardPage>
    );
  }
  const pool = await readJson<PageResponse<TalentPoolEntry>>(poolRes);
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  const roles = rolesRes.ok ? await readJson<RoleOption[]>(rolesRes) : [];
  const href = (next: number) => {
    const link = new URLSearchParams({ page: String(next) });
    if (q) link.set("q", q);
    if (club) link.set("club", club);
    return `/dashboard/ops/talent-pool?${link.toString()}`;
  };
  return (
    <DashboardPage title="Talent Pool" wide>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Coaches with an account and no current or upcoming club, longest waiting first. Club members who were never
        placed show here too; they are not placed until you place them.
      </p>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-3">
        <label className="text-sm font-medium text-ink">
          Name or email
          <input
            name="q"
            defaultValue={q}
            minLength={2}
            maxLength={100}
            className="mt-1 block min-h-11 rounded-xl border border-line bg-white px-3 text-sm"
          />
        </label>
        {club ? <input type="hidden" name="club" value={club} /> : null}
        <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand">
          Search
        </button>
      </form>
      {pool.content.length === 0 ? (
        <EmptyState title="Nobody is waiting" body={q ? "No waiting coach matches that search." : "Every active coach has a club."} />
      ) : (
        <TalentPoolTable
          rows={pool.content}
          organizations={orgs}
          roles={roles}
          initialClub={club}
          cardRates={me.features?.rateCards === true}
          records={me.features?.readinessRecords === true}
        />
      )}
      <Pages page={pool.page} size={pool.size} total={pool.totalElements} href={href} />
    </DashboardPage>
  );
}
