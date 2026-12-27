import { AtsWorkspace } from "@/components/saas/ats-workspace";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PipelineApplication, PipelineApplicationDetail } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";

export const metadata = pageMetadata("/dashboard/club/hiring");

export const dynamic = "force-dynamic";

type Query = {
  applicationId?: string;
  view?: string;
  q?: string;
  stage?: string;
  jobId?: string;
  /** The board's own club filter. `org` is the club chosen on the other pages. */
  organizationId?: string;
  org?: string;
};

export default async function ClubHiringPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/club/hiring");
  const params = await searchParams;
  const [{ clubs, failed }, applications, detail] = await Promise.all([
    chooseClub(me, "/dashboard/club/hiring", undefined),
    loadJson<PipelineApplication[]>("/api/v1/applications"),
    params.applicationId
      ? loadJson<PipelineApplicationDetail>(`/api/v1/applications/${encodeURIComponent(params.applicationId)}`)
      : null,
  ]);
  const chosen = clubs.find((club) => club.id === (params.organizationId ?? params.org));
  return (
    <DashboardPage
      title="Hiring"
      description="People who applied for your club's tennis jobs. Move them through the stages; Trivium places them with your club once they are hired."
      wide
    >
      {failed ? <LoadError what="part of this page" status={failed} /> : null}
      {applications.ok ? (
        <AtsWorkspace
          applications={applications.data}
          initialDetail={detail?.ok ? detail.data : null}
          organizations={clubs}
          view={params.view === "list" ? "list" : "board"}
          selectedId={params.applicationId}
          path="/dashboard/club/hiring"
          showPlacement={false}
          initialQuery={params.q ?? ""}
          initialStage={params.stage ?? ""}
          initialJobId={params.jobId ?? ""}
          initialOrgId={chosen?.id ?? ""}
        />
      ) : (
        <LoadError what="applicants" status={applications.status} />
      )}
    </DashboardPage>
  );
}
