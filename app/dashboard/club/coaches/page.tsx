import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { Pager } from "@/components/saas/pager";
import { PlacementList } from "@/components/saas/placement-list";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Placement } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { personLabel } from "@/lib/saas/labels";
import { slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/club/coaches");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/club/coaches";
const PAGE_SIZE = 25;

/** Coaches Trivium Sports has placed at the club. Read only: changes go through Trivium. */
export default async function ClubCoachesPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; show?: string; page?: string }>;
}) {
  const me = await requirePage("/dashboard/club/coaches");
  const params = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/coaches", params.org);
  if (!club) return <NoClub title="Coaches" failed={failed} />;
  const showAll = params.show === "all";
  const placements = await loadJson<Placement[]>(`/api/v1/organizations/${club.id}/placements`);
  const rows = (placements.ok ? placements.data : []).map((placement) => ({
    ...placement,
    title: personLabel(placement.coachDisplayName, null, "Coach without a profile name"),
  }));
  const current = rows.filter((row) => row.state !== "ENDED");
  const slice = slicePage(showAll ? rows : current, params.page, PAGE_SIZE);
  const href = (all: boolean, page = 1) =>
    withQuery(PATH, { org: club.id, show: all ? "all" : undefined, page: page > 1 ? page : undefined });
  return (
    <DashboardPage
      title="Coaches"
      description={`Coaches Trivium Sports has placed at ${club.name}. To ask for a change, contact Trivium Sports.`}
    >
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {!placements.ok ? (
        <LoadError what="your coaches" status={placements.status} />
      ) : (
        <>
          <FilterLinks
            label="Which coaches"
            links={[
              { href: href(false), label: "Now", count: current.length, active: !showAll },
              { href: href(true), label: "All, with past placements", count: rows.length, active: showAll },
            ]}
          />
          <PlacementList rows={slice.items} empty="No coaches placed at this club right now." />
          <Pager slice={slice} label="Pages of coaches" href={(page) => href(showAll, page)} />
        </>
      )}
    </DashboardPage>
  );
}
