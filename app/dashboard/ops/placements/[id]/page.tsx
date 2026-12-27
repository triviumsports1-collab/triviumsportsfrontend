import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { PlacementActions } from "@/components/saas/placement-actions";
import { PlacementTimeline } from "@/components/saas/placement-timeline";
import { StatusBadge } from "@/components/saas/status-badge";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsPlacement, Organization, PageResponse, PlacementTimelineEntry } from "@/lib/api/types";
import { canUsePlacementWorkflow, pageMetadata } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";
import { placementBadge } from "@/lib/saas/status";
import { formatDate, formatDateRange, placementDates } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";
import type { ReactNode } from "react";

export const metadata = pageMetadata("/dashboard/ops/placements/[id]");

export const dynamic = "force-dynamic";

export default async function OpsPlacementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage("/dashboard/ops/placements/[id]");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const workflow = me.features?.placementWorkflow === true;
  const canChange = canUsePlacementWorkflow(me);

  const placementRes = await springFetch(`/api/v1/placements/${id}`);
  if (placementRes.status === 404) notFound();
  if (!placementRes.ok) {
    return (
      <DashboardPage title="Placement">
        <LoadError what="this placement" status={placementRes.status} />
      </DashboardPage>
    );
  }
  const placement = await readJson<OpsPlacement>(placementRes);
  const [timelineRes, rolesRes, orgsRes, colleaguesRes] = await Promise.all([
    workflow ? springFetch(`/api/v1/placements/${id}/timeline`) : null,
    canChange ? springFetch("/api/v1/lookups/placement-roles") : null,
    canChange ? springFetch("/api/v1/organizations") : null,
    canChange
      ? springFetch(`/api/v1/placements/search?organizationId=${placement.organizationId}&current=true&size=50`)
      : null,
  ]);
  const partFailed = [rolesRes, orgsRes, colleaguesRes].find((response) => response && !response.ok);
  const timeline = timelineRes?.ok ? await readJson<PlacementTimelineEntry[]>(timelineRes) : [];
  const roles = rolesRes?.ok ? await readJson<{ code: string; label: string }[]>(rolesRes) : [];
  const orgs = orgsRes?.ok ? await readJson<Organization[]>(orgsRes) : [];
  const sameClub = colleaguesRes?.ok ? (await readJson<PageResponse<OpsPlacement>>(colleaguesRes)).content : [];
  const colleagues = [
    ...new Map(
      sameClub
        .filter((row) => row.coachUserId !== placement.coachUserId)
        .map((row) => [row.coachUserId, { id: row.coachUserId, label: personLabel(row.coachDisplayName, row.coachEmail) }]),
    ).values(),
  ];
  const coach = personLabel(placement.coachDisplayName, placement.coachEmail, "Coach");
  const venues = placement.venues ?? [];

  return (
    <DashboardPage title={`${coach} at ${placement.organizationName ?? "club"}`} wide>
      {partFailed ? <LoadError what="part of this page" status={partFailed.status} /> : null}
      <dl className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Status" value={<StatusBadge {...placementBadge(placement.state, placement.status)} />} />
        <Detail label="Dates" value={placementDates(placement)} />
        <Detail label="Role" value={placement.roleLabel ?? "Not set"} />
        <Detail label="Venues" value={venues.length === 0 ? "Every venue of the club" : venues.map((venue) => venue.name).join(", ")} />
        {placement.pausedFrom ? (
          <Detail label="Paused" value={placement.pausedUntil ? formatDateRange(placement.pausedFrom, placement.pausedUntil) : `From ${formatDate(placement.pausedFrom)}, until further notice`} />
        ) : null}
        {placement.replacesPlacementId ? (
          <div>
            <dt className="text-ink-muted">Moved from</dt>
            <dd>
              <Link href={`/dashboard/ops/placements/${placement.replacesPlacementId}`} className={textLink}>
                Earlier placement
              </Link>
            </dd>
          </div>
        ) : null}
        {placement.notes ? <Detail label="Staff notes" value={placement.notes} /> : null}
        {canChange && me.features?.readinessRecords === true ? (
          <div>
            <dt className="text-ink-muted">Compliance</dt>
            <dd>
              <Link
                href={`/dashboard/ops/coaches/${placement.coachUserId}/records`}
                className={textLink}
              >
                Coach&apos;s compliance records
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>
      {canChange ? (
        <PlacementActions
          placementId={placement.id}
          coachUserId={placement.coachUserId}
          state={placement.state ?? null}
          rowVersion={placement.rowVersion ?? 0}
          startsOn={placement.startsOn}
          endsOn={placement.endsOn}
          organizationId={placement.organizationId}
          roleCode={placement.roleCode ?? null}
          notes={placement.notes ?? null}
          roles={roles}
          clubs={orgs
            .filter((club) => club.verificationStatus === "VERIFIED" || club.id === placement.organizationId)
            .map((club) => ({ id: club.id, label: club.name }))}
          colleagues={colleagues}
        />
      ) : null}
      {workflow ? (
        <section aria-labelledby="placement-history" className="grid gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 id="placement-history" className="text-lg font-semibold">
            History
          </h2>
          {timelineRes && !timelineRes.ok ? <LoadError what="the history" status={timelineRes.status} /> : <PlacementTimeline entries={timeline} />}
        </section>
      ) : null}
    </DashboardPage>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
