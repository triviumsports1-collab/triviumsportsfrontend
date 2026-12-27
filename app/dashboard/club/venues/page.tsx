import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { VenueForm } from "@/components/saas/venue-form";
import { VenueList } from "@/components/saas/venue-list";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Venue } from "@/lib/api/types";
import { canInClub, pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { timeZoneOptions } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/club/venues");

export default async function ClubVenuesPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requirePage("/dashboard/club/venues");
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/venues", (await searchParams).org);
  if (!club) return <NoClub title="Venues" failed={failed} />;
  // Venues are changed only by people who run this club; other members can still see them.
  const canManage = canInClub(me, club.id, "manage");
  const venues = await loadJson<Venue[]>(`/api/v1/organizations/${club.id}/locations`);
  return (
    <DashboardPage
      title="Venues"
      description={`Where coaches work for ${club.name}. Hours are recorded in each venue's own time zone, also when the clocks change.`}
    >
      <ClubSwitcher clubs={clubs} current={club.id} path="/dashboard/club/venues" />
      {canManage ? (
        <Disclosure label="Add a venue" open={venues.ok && venues.data.length === 0}>
          <VenueForm key={club.id} organizationId={club.id} defaultTimeZone={club.defaultTimeZone} zones={timeZoneOptions()} />
        </Disclosure>
      ) : null}
      {venues.ok ? (
        <VenueList venues={venues.data} features={me.features} canManage={canManage} />
      ) : (
        <LoadError what="your venues" status={venues.status} />
      )}
    </DashboardPage>
  );
}
