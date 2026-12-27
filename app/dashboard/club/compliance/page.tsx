import Link from "next/link";
import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { VisaTimeline } from "@/components/saas/visa-timeline";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Organization, Placement, VisaSnapshot } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";

export const metadata = pageMetadata("/dashboard/club/compliance");

type ClubVisa = {
  userId: string;
  shareWithClubs: boolean;
  disclaimer: string;
  currentStatus?: VisaSnapshot["currentStatus"];
  targetPathway?: VisaSnapshot["targetPathway"];
  workAuthorizedNow?: boolean;
  statusExpiresOn?: string | null;
  eadExpiresOn?: string | null;
};

export default async function ClubCompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ coachUserId?: string; org?: string }>;
}) {
  await requirePage("/dashboard/club/compliance");
  const { coachUserId, org: requestedOrgId } = await searchParams;
  const orgs = await loadJson<Organization[]>("/api/v1/organizations");
  if (!orgs.ok) {
    return (
      <DashboardPage title="Coach authorization flags">
        <LoadError what="your club" status={orgs.status} />
      </DashboardPage>
    );
  }
  const org = orgs.data.find((candidate) => candidate.id === requestedOrgId) ?? orgs.data[0];
  const placements = org ? await loadJson<Placement[]>(`/api/v1/organizations/${org.id}/placements`) : null;
  // Coaches currently placed with the club, once each: the API shows flags for active placements only.
  const coaches = new Map<string, string>();
  if (placements?.ok) {
    for (const placement of placements.data) {
      if (placement.status === "ACTIVE" && !coaches.has(placement.coachUserId)) {
        coaches.set(placement.coachUserId, personLabel(placement.coachDisplayName, null, "Coach without a profile name"));
      }
    }
  }
  const selected = coachUserId && coaches.has(coachUserId) ? coachUserId : null;
  const snapshot = org && selected
    ? await loadJson<ClubVisa>(`/api/v1/organizations/${org.id}/coaches/${encodeURIComponent(selected)}/visa-snapshot`)
    : null;
  const visa = snapshot?.ok ? snapshot.data : null;
  return (
    <DashboardPage title="Coach authorization flags">
      {org ? <ClubSwitcher clubs={orgs.data} current={org.id} path="/dashboard/club/compliance" /> : null}
      <p className="text-sm text-ink-muted">
        Clubs only see flags a coach has chosen to share. Notes and passport details stay private.
      </p>
      {!org ? <EmptyState title="No club" body="Authorization flags need a club profile." /> : null}
      {placements && !placements.ok ? <LoadError what="your coaches" status={placements.status} /> : null}
      {placements?.ok && coaches.size === 0 ? (
        <EmptyState title="No coaches yet" body="Coaches currently placed with your club will be listed here." />
      ) : null}
      {coaches.size > 0 ? (
        <nav aria-label="Coaches" className="flex flex-wrap gap-2">
          {[...coaches.entries()]
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([id, name]) => (
              <Link
                key={id}
                href={`/dashboard/club/compliance?${new URLSearchParams({ org: org?.id ?? "", coachUserId: id }).toString()}`}
                aria-current={id === selected ? "page" : undefined}
                className={
                  id === selected
                    ? "inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
                    : "inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium text-ink"
                }
              >
                {name}
              </Link>
            ))}
        </nav>
      ) : null}
      {coachUserId && !selected && placements?.ok ? (
        <EmptyState title="Not available" body="This coach is not placed with your club." />
      ) : null}
      {snapshot && !snapshot.ok && snapshot.status !== 404 ? (
        <LoadError what="this coach's flags" status={snapshot.status} />
      ) : null}
      {snapshot && !snapshot.ok && snapshot.status === 404 ? (
        <EmptyState title="Nothing shared yet" body="This coach has not added work-authorization flags." />
      ) : null}
      {visa && visa.shareWithClubs === false ? (
        <EmptyState title="Not shared" body="This coach has not enabled club visibility on their work-authorization flags." />
      ) : null}
      {visa && visa.shareWithClubs ? (
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-sm text-ink-muted">{visa.disclaimer}</p>
          <p className="mt-3 text-sm">
            Status {visa.currentStatus ?? "—"} · Target {visa.targetPathway ?? "—"} · Authorized now{" "}
            {visa.workAuthorizedNow ? "yes" : "no"}
          </p>
          <div className="mt-4">
            <VisaTimeline
              snapshot={{
                userId: visa.userId,
                currentStatus: visa.currentStatus ?? null,
                targetPathway: visa.targetPathway ?? null,
                workAuthorizedNow: visa.workAuthorizedNow ?? false,
                counselEngaged: false,
                shareWithClubs: true,
                statusStartsOn: null,
                statusExpiresOn: visa.statusExpiresOn ?? null,
                eadExpiresOn: visa.eadExpiresOn ?? null,
                passportExpiresOn: null,
                petitionStage: null,
                notes: null,
                disclaimer: visa.disclaimer,
              }}
            />
          </div>
        </div>
      ) : null}
    </DashboardPage>
  );
}
