import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { ShiftList } from "@/components/saas/shift-list";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { Placement, Shift } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { splitShifts } from "@/lib/saas/coach-hours";
import { slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/coach/shifts");

const PATH = "/dashboard/coach/shifts";
const PAGE_SIZE = 20;

export default async function CoachShiftsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[]; page?: string | string[] }>;
}) {
  await requirePage("/dashboard/coach/shifts");
  const { view, page } = await searchParams;
  const showPast = view === "past";
  const [response, placementsRes] = await Promise.all([springFetch("/api/v1/me/shifts"), springFetch("/api/v1/me/placements")]);
  const loadFailed = failedStatus(response);
  const { upcoming, past } = splitShifts(response.ok ? await readJson<Shift[]>(response) : [], new Date());
  // Club names only add detail: without them the shifts still show.
  const placements = placementsRes.ok ? await readJson<Placement[]>(placementsRes) : [];
  const clubName = new Map(placements.map((placement) => [placement.organizationId, placement.organizationName ?? "Club"]));
  const slice = slicePage(showPast ? past : upcoming, page, PAGE_SIZE);
  return (
    <DashboardPage title="Shifts" description="Set by your clubs. Times are the local time at each venue.">
      {!response.ok ? (
        <LoadError what="your shifts" status={loadFailed ?? response.status} />
      ) : (
        <>
          <FilterLinks
            label="Which shifts"
            links={[
              { href: PATH, label: "Upcoming", count: upcoming.length, active: !showPast },
              { href: `${PATH}?view=past`, label: "Past", count: past.length, active: showPast },
            ]}
          />
          {slice.total === 0 ? (
            showPast ? (
              <EmptyState title="No past shifts" body="Shifts move here once they are over." />
            ) : (
              <EmptyState title="No upcoming shifts" body="When your club schedules you, the shift shows here." />
            )
          ) : (
            <ShiftList shifts={slice.items} clubName={clubName} />
          )}
          <Pager
            slice={slice}
            label="Pages of shifts"
            href={(next) => withQuery(PATH, { view: showPast ? "past" : undefined, page: next > 1 ? next : undefined })}
          />
        </>
      )}
    </DashboardPage>
  );
}
