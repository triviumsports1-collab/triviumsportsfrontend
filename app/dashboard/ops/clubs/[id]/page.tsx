import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { StatusBadge } from "@/components/saas/status-badge";
import { VenueForm } from "@/components/saas/venue-form";
import { VenueList } from "@/components/saas/venue-list";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsPlacement, Organization, PageResponse, Venue } from "@/lib/api/types";
import { canOpen, canUsePlacementWorkflow, pageMetadata } from "@/lib/auth/access";
import { personLabel, statusLabel } from "@/lib/saas/labels";
import { placementBadge } from "@/lib/saas/status";
import { placementDates, timeZoneOptions } from "@/lib/saas/time-format";
import { outlineButton, primaryButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/clubs/[id]");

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
  const placed = coachesRes.ok ? await readJson<PageResponse<OpsPlacement>>(coachesRes) : null;
  const coaches = placed?.content ?? [];
  const coachTotal = placed?.totalElements ?? 0;
  const venues = venuesRes.ok ? await readJson<Venue[]>(venuesRes) : [];

  return (
    <DashboardPage
      title={club.name}
      description={`${[club.city, club.state].filter(Boolean).join(", ") || "Location not set"} · ${statusLabel(club.verificationStatus)}`}
      actions={canPlace ? (
        <>
          <Link
            href={`/dashboard/ops/talent-pool?club=${club.id}`}
            className={primaryButton}
          >
            Place coaches
          </Link>
          <Link
            href="/dashboard/ops/directory"
            className={outlineButton}
          >
            Find a coach
          </Link>
        </>
      ) : null}
      wide
    >

      <section aria-labelledby="club-coaches" className="grid gap-3">
        <h2 id="club-coaches" className="text-lg font-semibold">
          Coaches placed now{coachesRes.ok ? ` (${coachTotal})` : ""}
        </h2>
        {!coachesRes.ok ? <LoadError what="the coaches" status={coachesRes.status} /> : null}
        {coachesRes.ok && coaches.length === 0 ? <p className="text-sm text-ink-muted">No coach is placed here now.</p> : null}
        {coaches.length === 0 ? null : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {coaches.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  {canOpenPlacement ? (
                    <Link href={`/dashboard/ops/placements/${row.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                      {personLabel(row.coachDisplayName, row.coachEmail)}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">{personLabel(row.coachDisplayName, row.coachEmail)}</span>
                  )}
                  <span className="block text-ink-muted">
                    {row.roleLabel ? `${row.roleLabel} · ` : ""}
                    {placementDates(row)}
                  </span>
                </span>
                <StatusBadge {...placementBadge(row.state, row.status)} />
              </li>
            ))}
          </ul>
        )}
        {coachTotal > coaches.length ? (
          <p>
            <Link href={`/dashboard/ops/placements?org=${id}`} className={`inline-flex min-h-11 items-center text-sm ${textLink}`}>
              All {coachTotal} placements
            </Link>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="club-venues" className="grid gap-3">
        <h2 id="club-venues" className="text-lg font-semibold">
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
