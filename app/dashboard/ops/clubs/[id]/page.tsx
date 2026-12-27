import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { VenueForm } from "@/components/saas/venue-form";
import { VenueList } from "@/components/saas/venue-list";
import { placementStateLabel } from "@/components/saas/placement-timeline";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsPlacement, Organization, PageResponse, Venue } from "@/lib/api/types";
import { canOpen, canUsePlacementWorkflow } from "@/lib/auth/access";
import { personLabel, statusLabel } from "@/lib/saas/labels";
import { timeZoneOptions } from "@/lib/saas/time-format";

export const dynamic = "force-dynamic";

/** One club for Trivium staff: its venues and the coaches placed there now, with a way to place more. */
export default async function OpsClubPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage("/dashboard/ops/clubs/[id]");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const canPlace = canUsePlacementWorkflow(me);
  const canOpenPlacement = canOpen(me, "/dashboard/ops/placements/[id]");

  const clubRes = await springFetch(`/api/v1/organizations/${id}`);
  if (clubRes.status === 404) notFound();
  if (!clubRes.ok) {
    return (
      <DashboardPage title="Club">
        <LoadError what="this club" status={clubRes.status} />
      </DashboardPage>
    );
  }
  const club = await readJson<Organization>(clubRes);
  const [coachesRes, venuesRes] = await Promise.all([
    springFetch(`/api/v1/placements/search?organizationId=${id}&current=true&size=50`),
    springFetch(`/api/v1/organizations/${id}/locations`),
  ]);
  const coaches = coachesRes.ok ? (await readJson<PageResponse<OpsPlacement>>(coachesRes)).content : [];
  const venues = venuesRes.ok ? await readJson<Venue[]>(venuesRes) : [];

  return (
    <DashboardPage title={club.name} wide>
      <p className="text-sm text-ink-muted">
        {[club.city, club.state].filter(Boolean).join(", ") || "Location not set"} · {statusLabel(club.verificationStatus)}
      </p>
      {canPlace ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/dashboard/ops/talent-pool?club=${club.id}`}
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
          >
            Place coaches from the Talent Pool
          </Link>
          <Link
            href="/dashboard/ops/directory"
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand"
          >
            Find a coach in the Directory
          </Link>
        </div>
      ) : null}

      <section aria-labelledby="club-coaches" className="grid gap-3">
        <h2 id="club-coaches" className="text-base font-semibold text-ink">
          Coaches ({coaches.length})
        </h2>
        {!coachesRes.ok ? <LoadError what="the coaches" status={coachesRes.status} /> : null}
        {coaches.length === 0 ? (
          <p className="text-sm text-ink-muted">No coach is placed here now.</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {coaches.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  {canOpenPlacement ? (
                    <Link href={`/dashboard/ops/placements/${row.id}`} className="font-medium text-ink underline decoration-brand underline-offset-4">
                      {personLabel(row.coachDisplayName, row.coachEmail)}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">{personLabel(row.coachDisplayName, row.coachEmail)}</span>
                  )}
                  <span className="block text-ink-muted">
                    {row.roleLabel ? `${row.roleLabel} · ` : ""}
                    {row.startsOn ?? "—"} → {row.endsOn ?? "no end date"}
                  </span>
                </span>
                <span className="inline-flex rounded-full bg-brand/20 px-2.5 py-1 text-xs font-semibold text-ink">
                  {placementStateLabel(row.state, row.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="club-venues" className="grid gap-3">
        <h2 id="club-venues" className="text-base font-semibold text-ink">
          Venues
        </h2>
        {venuesRes.ok ? (
          <VenueList venues={venues} features={me.features} canManage atVenue={false} />
        ) : (
          <LoadError what="the venues" status={venuesRes.status} />
        )}
        <VenueForm organizationId={club.id} defaultTimeZone={club.defaultTimeZone} zones={timeZoneOptions()} />
      </section>
    </DashboardPage>
  );
}
