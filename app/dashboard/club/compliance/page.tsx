import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { StatusBadge } from "@/components/saas/status-badge";
import { VisaTimeline } from "@/components/saas/visa-timeline";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Placement, VisaPathway } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { PATHWAY_LABEL } from "@/lib/saas/coach-hours";
import { personLabel } from "@/lib/saas/labels";
import { withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/club/compliance");

const PATH = "/dashboard/club/compliance";

/** What the API gives a club. While the coach does not share, only the first two and the disclaimer are filled in. */
type ClubVisa = {
  userId: string;
  shareWithClubs: boolean;
  disclaimer: string;
  currentStatus?: VisaPathway | null;
  targetPathway?: VisaPathway | null;
  workAuthorizedNow?: boolean;
  statusExpiresOn?: string | null;
  eadExpiresOn?: string | null;
};

const pathway = (value: VisaPathway | null | undefined) => (value ? (PATHWAY_LABEL[value] ?? value) : "Not given");

export default async function ClubCompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ coachUserId?: string; org?: string }>;
}) {
  const me = await requirePage("/dashboard/club/compliance");
  const { coachUserId, org } = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/compliance", org);
  if (!club) return <NoClub title="Work authorization" failed={failed} />;
  const placements = await loadJson<Placement[]>(`/api/v1/organizations/${club.id}/placements`);
  // Coaches currently placed with the club, once each: the API answers for active placements only.
  const coaches = new Map<string, string>();
  for (const placement of placements.ok ? placements.data : []) {
    if (placement.status === "ACTIVE" && !coaches.has(placement.coachUserId)) {
      coaches.set(placement.coachUserId, personLabel(placement.coachDisplayName, null, "Coach without a profile name"));
    }
  }
  const selected = coachUserId && coaches.has(coachUserId) ? coachUserId : null;
  return (
    <DashboardPage
      title="Work authorization"
      description="What coaches chose to share with your club. Notes and passport details always stay private."
    >
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {!placements.ok ? (
        <LoadError what="your coaches" status={placements.status} />
      ) : coaches.size === 0 ? (
        <EmptyState title="No coaches yet" body="Coaches currently placed with your club will be listed here." />
      ) : (
        <FilterLinks
          label="Coaches"
          prefix="Coach"
          links={[...coaches.entries()]
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([id, name]) => ({ href: withQuery(PATH, { org: club.id, coachUserId: id }), label: name, active: id === selected }))}
        />
      )}
      {selected ? (
        <CoachAuthorization clubId={club.id} coachId={selected} name={coaches.get(selected) ?? "Coach"} />
      ) : coachUserId && placements.ok ? (
        <EmptyState title="Not available" body="This coach is not placed with your club." />
      ) : coaches.size > 0 ? (
        <p className="text-sm text-ink-muted">Choose a coach to see what they share.</p>
      ) : null}
    </DashboardPage>
  );
}

async function CoachAuthorization({ clubId, coachId, name }: { clubId: string; coachId: string; name: string }) {
  const loaded = await loadJson<ClubVisa>(`/api/v1/organizations/${clubId}/coaches/${encodeURIComponent(coachId)}/visa-snapshot`);
  if (!loaded.ok) {
    return loaded.status === 404 ? (
      <EmptyState title="Nothing shared yet" body={`${name} has not added work authorization details.`} />
    ) : (
      <LoadError what="this coach's work authorization" status={loaded.status} />
    );
  }
  const visa = loaded.data;
  if (!visa.shareWithClubs) {
    return <EmptyState title="Not shared" body={`${name} has not chosen to share work authorization with clubs.`} />;
  }
  return (
    <section aria-labelledby="coach-authorization" className="grid gap-4">
      <h2 id="coach-authorization" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
        {name}
        {visa.workAuthorizedNow ? (
          <StatusBadge label="Authorized to work now" tone="good" />
        ) : (
          <StatusBadge label="Not marked as authorized to work" tone="waiting" />
        )}
      </h2>
      <dl className="grid gap-4 rounded-2xl border border-line bg-white p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">Status now</dt>
          <dd className="mt-1 font-medium">{pathway(visa.currentStatus)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Working towards</dt>
          <dd className="mt-1 font-medium">{pathway(visa.targetPathway)}</dd>
        </div>
      </dl>
      <VisaTimeline
        forClub
        snapshot={{
          statusExpiresOn: visa.statusExpiresOn ?? null,
          eadExpiresOn: visa.eadExpiresOn ?? null,
          passportExpiresOn: null,
        }}
      />
      <p className="text-sm text-ink-muted">Entered by the coach. {visa.disclaimer}</p>
    </section>
  );
}
