import { EmptyState } from "@/components/saas/empty-state";
import { StatusBadge } from "@/components/saas/status-badge";
import { VenueCheckSettings } from "@/components/saas/venue-check-settings";
import { VenueActiveToggle } from "@/components/saas/venue-form";
import type { MeFeatures, Venue } from "@/lib/api/types";

/** A club's venues with their check-in position. Used by the club's own page and by Trivium staff. */
export function VenueList({
  venues,
  features,
  canManage,
  atVenue = true,
}: {
  venues: Venue[];
  features: MeFeatures | undefined;
  canManage: boolean;
  /** False for Trivium staff: they work away from the venue, so "Use my location" is not offered. */
  atVenue?: boolean;
}) {
  const locationFeature = features?.timeLocationCheck === true;
  if (venues.length === 0) {
    return <EmptyState title="No venues yet" body="Add the courts or sites where coaches work." />;
  }
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {venues.map((venue) => (
        <li key={venue.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="flex flex-wrap items-center gap-2 font-medium">
              {venue.name}
              {venue.active ? null : <StatusBadge label="Inactive" tone="quiet" />}
            </p>
            <p className="text-sm text-ink-muted">
              {venue.timeZone.replaceAll("_", " ")}
              {venue.addressText ? ` · ${venue.addressText}` : ""}
            </p>
            {locationFeature ? (
              <p className="text-sm text-ink-muted">
                {venue.latitude === null || venue.longitude === null
                  ? "Position not set"
                  : `Position ${venue.latitude}, ${venue.longitude} · ${venue.checkRadiusM} m radius`}
              </p>
            ) : null}
          </div>
          {canManage ? <VenueActiveToggle locationId={venue.id} name={venue.name} active={venue.active} /> : null}
          {canManage && venue.active ? (
            <VenueCheckSettings
              venue={venue}
              locationFeature={locationFeature}
              qrFeature={features?.timeQr === true}
              screenFeature={features?.timeVenueScreen === true}
              atVenue={atVenue}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
