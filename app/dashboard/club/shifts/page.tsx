import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { Pager } from "@/components/saas/pager";
import { ShiftForm } from "@/components/saas/shift-form";
import { ShiftList } from "@/components/saas/shift-list";
import { loadJson, requirePage } from "@/lib/api/server";
import type { ClubCoachOption, Shift, Venue } from "@/lib/api/types";
import { canInClub, pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { splitShifts } from "@/lib/saas/coach-hours";
import { slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/club/shifts");

const PATH = "/dashboard/club/shifts";
const PAGE_SIZE = 20;

type Query = Record<"org" | "view" | "page", string | string[] | undefined>;

export default async function ClubShiftsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/club/shifts");
  const params = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/shifts", params.org);
  if (!club) return <NoClub title="Shifts" failed={failed} />;
  const canAssign = canInClub(me, club.id, "manage");
  const [shifts, venues, coaches] = await Promise.all([
    loadJson<Shift[]>(`/api/v1/organizations/${club.id}/shifts`),
    canAssign ? loadJson<Venue[]>(`/api/v1/organizations/${club.id}/locations`) : null,
    canAssign ? loadJson<ClubCoachOption[]>(`/api/v1/organizations/${club.id}/lookups/coaches`) : null,
  ]);
  const { upcoming, past } = splitShifts(shifts.ok ? shifts.data : [], new Date());
  const showPast = params.view === "past";
  const slice = slicePage(showPast ? past : upcoming, params.page, PAGE_SIZE);
  const formFailed = [venues, coaches].find((part) => part?.ok === false);

  return (
    <DashboardPage title="Shifts" description={`Coaches booked at ${club.name}. Times are the local time at each venue.`}>
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {formFailed && !formFailed.ok ? (
        // Without the venues a shift would be saved in the wrong time zone, so there is no form.
        <LoadError what="your coaches and venues" status={formFailed.status} />
      ) : coaches?.ok && venues?.ok ? (
        <Disclosure label="Assign a shift" open={shifts.ok && upcoming.length === 0 && !showPast}>
          <ShiftForm
            key={club.id}
            organizationId={club.id}
            coaches={coaches.data}
            venues={venues.data.filter((venue) => venue.active).map(({ id, name, timeZone }) => ({ id, name, timeZone }))}
            clubTimeZone={club.defaultTimeZone ?? null}
          />
        </Disclosure>
      ) : null}
      {!shifts.ok ? (
        <LoadError what="shifts" status={shifts.status} />
      ) : (
        <>
          <FilterLinks
            label="Which shifts"
            links={[
              { href: withQuery(PATH, { org: club.id }), label: "Upcoming", count: upcoming.length, active: !showPast },
              { href: withQuery(PATH, { org: club.id, view: "past" }), label: "Past", count: past.length, active: showPast },
            ]}
          />
          {slice.total === 0 ? (
            showPast ? (
              <EmptyState title="No past shifts" body="Shifts move here once they are over." />
            ) : (
              <EmptyState
                title="No upcoming shifts"
                body={canAssign ? "Assign a coach to a court time above." : "Shifts your club schedules will show here."}
              />
            )
          ) : (
            <ShiftList shifts={slice.items} />
          )}
          <Pager
            slice={slice}
            label="Pages of shifts"
            href={(next) => withQuery(PATH, { org: club.id, view: showPast ? "past" : undefined, page: next > 1 ? next : undefined })}
          />
        </>
      )}
    </DashboardPage>
  );
}
