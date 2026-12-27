import Link from "next/link";
import { AtsWorkspace } from "@/components/saas/ats-workspace";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { HiringExcelExportButton } from "@/components/saas/hiring-excel-export-button";
import { LoadError } from "@/components/saas/load-error";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Organization } from "@/lib/api/types";
import { can, pageMetadata } from "@/lib/auth/access";
import { readHiringQuery, type HiringParams } from "@/lib/saas/hiring";
import { loadHiring } from "@/lib/saas/hiring-page";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/hiring");

export const dynamic = "force-dynamic";

export default async function OpsHiringPage({ searchParams }: { searchParams: Promise<HiringParams> }) {
  const me = await requirePage("/dashboard/ops/hiring");
  const params = await searchParams;
  const [clubs, { result, query, detail, openId }] = await Promise.all([
    loadJson<Organization[]>("/api/v1/organizations"),
    loadHiring(readHiringQuery(params), params.applicationId),
  ]);
  return (
    <DashboardPage
      title="Hiring"
      description={
        <>
          Everyone who applied for a club&apos;s job. After an offer or hire, assign the coach to a club from their card;
          they then appear under{" "}
          <Link href="/dashboard/ops/placements" className={textLink}>
            Placements
          </Link>
          .
        </>
      }
      wide
    >
      {!clubs.ok ? <LoadError what="the clubs" status={clubs.status} /> : null}
      {result.ok ? (
        <AtsWorkspace
          result={result.data}
          query={query}
          initialDetail={detail}
          organizations={clubs.ok ? clubs.data : []}
          selectedId={openId}
          path="/dashboard/ops/hiring"
          showPlacement={can(me, "placements.change")}
          canInvite={me.features?.invitations === true}
          toolbar={<HiringExcelExportButton />}
        />
      ) : (
        <LoadError what="the applicants" status={result.status} />
      )}
    </DashboardPage>
  );
}
