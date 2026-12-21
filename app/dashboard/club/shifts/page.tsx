import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { ShiftForm } from "@/components/saas/shift-form";
import { loadJson, requireRoles } from "@/lib/api/server";
import type { ClubCoachOption, Organization, Shift, Venue } from "@/lib/api/types";
import { managesClub } from "@/lib/auth/memberships";
import { CLUB_ROLES } from "@/lib/auth/roles";
import { personLabel, statusLabel } from "@/lib/saas/labels";
import { formatInZone, formatTimeInZone } from "@/lib/saas/time-format";

export default async function ClubShiftsPage() {
  const me = await requireRoles(CLUB_ROLES);
  const orgs = await loadJson<Organization[]>("/api/v1/organizations");
  if (!orgs.ok) {
    return (
      <DashboardPage title="Shifts">
        <LoadError what="your club" status={orgs.status} />
      </DashboardPage>
    );
  }
  const org = orgs.data[0];
  if (!org) {
    return (
      <DashboardPage title="Shifts">
        <EmptyState title="No club" body="Assign courts after a club profile exists." />
      </DashboardPage>
    );
  }
  const canAssign = managesClub(me.memberships, org.id);
  const [shifts, venues, coaches] = await Promise.all([
    loadJson<Shift[]>(`/api/v1/organizations/${org.id}/shifts`),
    loadJson<Venue[]>(`/api/v1/organizations/${org.id}/locations`),
    canAssign
      ? loadJson<ClubCoachOption[]>(`/api/v1/organizations/${org.id}/lookups/coaches`)
      : Promise.resolve(null),
  ]);
  const fallbackZone = org.defaultTimeZone ?? "America/New_York";

  return (
    <DashboardPage title="Shifts">
      {canAssign ? (
        coaches && !coaches.ok ? (
          <LoadError what="your coaches" status={coaches.status} />
        ) : (
          <ShiftForm
            organizationId={org.id}
            coaches={coaches?.ok ? coaches.data : []}
            venues={
              venues.ok
                ? venues.data.filter((venue) => venue.active).map(({ id, name, timeZone }) => ({ id, name, timeZone }))
                : []
            }
            clubTimeZone={org.defaultTimeZone ?? null}
          />
        )
      ) : null}
      {!shifts.ok ? (
        <LoadError what="shifts" status={shifts.status} />
      ) : shifts.data.length === 0 ? (
        <EmptyState
          title="No shifts"
          body={canAssign ? "Assign a coach to a court time above." : "Shifts your club schedules will show here."}
        />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {shifts.data.map((shift) => {
            const zone = shift.timeZone ?? fallbackZone;
            const place = [shift.venueName, shift.location].filter(Boolean).join(" · ") || "Court";
            return (
              <li key={shift.id} className="px-4 py-3 text-sm">
                <p className="font-medium text-ink">
                  {personLabel(shift.coachDisplayName)} · {place}
                </p>
                <p className="text-ink-muted">
                  {formatInZone(shift.startsAt, zone)} – {formatTimeInZone(shift.endsAt, zone)}
                  {shift.activityType ? ` · ${shift.activityType}` : ""} · {statusLabel(shift.status)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardPage>
  );
}
