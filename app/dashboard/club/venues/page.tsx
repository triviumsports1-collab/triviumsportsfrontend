import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { VenueCheckSettings } from "@/components/saas/venue-check-settings";
import { VenueActiveToggle, VenueForm } from "@/components/saas/venue-form";
import { readJson, requireRoles, springFetch } from "@/lib/api/server";
import { CLUB_ROLES } from "@/lib/auth/roles";
import type { Organization, Venue } from "@/lib/api/types";
import { timeZoneOptions } from "@/lib/saas/time-format";

export default async function ClubVenuesPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireRoles(CLUB_ROLES);
  const canManage = me.role === "EMPLOYER" || me.role === "CLUB_DIRECTOR";
  const locationFeature = me.features?.timeLocationCheck === true;
  const qrFeature = me.features?.timeQr === true;
  const screenFeature = me.features?.timeVenueScreen === true;
  const { org: requestedOrgId } = await searchParams;
  const orgsRes = await springFetch("/api/v1/organizations");
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  const org = orgs.find((candidate) => candidate.id === requestedOrgId) ?? orgs[0];
  if (!org) {
    return (
      <DashboardPage title="Venues">
        <EmptyState title="No club" body="Add venues after your club profile exists." />
      </DashboardPage>
    );
  }
  const response = await springFetch(`/api/v1/organizations/${org.id}/locations`);
  const venues = response.ok ? await readJson<Venue[]>(response) : [];
  return (
    <DashboardPage title="Venues">
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Where your coaches work. Each venue has its own time zone, so hours are recorded in local time,
        including across daylight saving changes.
      </p>
      {orgs.length > 1 ? (
        <nav aria-label="Choose club" className="flex flex-wrap gap-2">
          {orgs.map((candidate) => (
            <Link
              key={candidate.id}
              href={`/dashboard/club/venues?org=${candidate.id}`}
              aria-current={candidate.id === org.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                candidate.id === org.id ? "border-brand bg-brand text-ink" : "border-line bg-white"
              }`}
            >
              {candidate.name}
            </Link>
          ))}
        </nav>
      ) : null}
      {canManage ? <VenueForm organizationId={org.id} defaultTimeZone={org.defaultTimeZone} zones={timeZoneOptions()} /> : null}
      {venues.length === 0 ? (
        <EmptyState title="No venues yet" body="Add the courts or sites where your coaches work." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {venues.map((venue) => (
            <li key={venue.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">
                  {venue.name}
                  {venue.active ? "" : <span className="ml-2 text-sm font-normal text-ink-muted">(inactive)</span>}
                </p>
                <p className="text-sm text-ink-muted">
                  {venue.timeZone.replaceAll("_", " ")}
                  {venue.addressText ? ` · ${venue.addressText}` : ""}
                </p>
              </div>
              {canManage ? <VenueActiveToggle locationId={venue.id} active={venue.active} /> : null}
              {canManage && venue.active ? (
                <VenueCheckSettings
                  venue={venue}
                  locationFeature={locationFeature}
                  qrFeature={qrFeature}
                  screenFeature={screenFeature}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
