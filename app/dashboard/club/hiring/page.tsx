import { AtsWorkspace } from "@/components/saas/ats-workspace";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { readHiringQuery, type HiringParams } from "@/lib/saas/hiring";
import { loadHiring } from "@/lib/saas/hiring-page";

export const metadata = pageMetadata("/dashboard/club/hiring");

export const dynamic = "force-dynamic";

/** `organizationId` is the board's own club filter; `org` is the club chosen on the other pages. */
type Query = HiringParams & { org?: string | string[] };

export default async function ClubHiringPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/club/hiring");
  const params = await searchParams;
  const [{ clubs, failed }, { result, query, detail, openId }] = await Promise.all([
    chooseClub(me, "/dashboard/club/hiring", undefined),
    loadHiring(readHiringQuery({ ...params, organizationId: params.organizationId ?? params.org }), params.applicationId),
  ]);
  return (
    <DashboardPage
      title="Hiring"
      description="People who applied for your club's tennis jobs. Move them through the stages; Trivium places them with your club once they are hired."
      wide
    >
      {failed ? <LoadError what="part of this page" status={failed} /> : null}
      {result.ok ? (
        <AtsWorkspace
          result={result.data}
          query={query}
          initialDetail={detail}
          organizations={clubs}
          selectedId={openId}
          path="/dashboard/club/hiring"
          showPlacement={false}
        />
      ) : (
        <LoadError what="applicants" status={result.status} />
      )}
    </DashboardPage>
  );
}
