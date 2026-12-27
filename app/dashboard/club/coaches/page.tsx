import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { PlacementList } from "@/components/saas/placement-list";
import { failedStatus, readJson, requirePage, springFetch } from "@/lib/api/server";
import type { Organization, Placement } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";

export const metadata = pageMetadata("/dashboard/club/coaches");

export const dynamic = "force-dynamic";

/** Coaches Trivium Sports has placed at the club. Read only: changes go through Trivium. */
export default async function ClubCoachesPage({ searchParams }: { searchParams: Promise<{ org?: string; show?: string }> }) {
  await requirePage("/dashboard/club/coaches");
  const params = await searchParams;
  const orgsRes = await springFetch("/api/v1/organizations");
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  const org = orgs.find((candidate) => candidate.id === params.org) ?? orgs[0];
  if (!org) {
    return (
      <DashboardPage title="Coaches">
        {failedStatus(orgsRes) ? <LoadError what="your clubs" status={orgsRes.status} /> : null}
        <EmptyState title="Nothing to show yet" body="Coaches placed at your club by Trivium Sports will show here." />
      </DashboardPage>
    );
  }
  const showEnded = params.show === "all";
  const placementsRes = await springFetch(`/api/v1/organizations/${org.id}/placements`);
  const placements = placementsRes.ok ? await readJson<Placement[]>(placementsRes) : [];
  const rows = placements
    .filter((placement) => showEnded || placement.state !== "ENDED")
    .map((placement) => ({ ...placement, title: personLabel(placement.coachDisplayName, null, "Coach") }));
  const link = (clubId: string, all: boolean) =>
    `/dashboard/club/coaches?${new URLSearchParams(all ? { org: clubId, show: "all" } : { org: clubId }).toString()}`;
  return (
    <DashboardPage title="Coaches">
      {!placementsRes.ok ? <LoadError what="coaches" status={placementsRes.status} /> : null}
      {orgs.length > 1 ? (
        <nav aria-label="Choose club" className="flex flex-wrap gap-2">
          {orgs.map((candidate) => (
            <Link
              key={candidate.id}
              href={link(candidate.id, showEnded)}
              aria-current={candidate.id === org.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                candidate.id === org.id ? "border-brand bg-brand text-ink" : "border-line bg-white"
              }`}
            >
              {candidate.name}
            </Link>
          ))}
        </nav>
      ) : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Coaches Trivium Sports has placed at {org.name}. To ask for a change, contact Trivium Sports.
      </p>
      <Link
        href={link(org.id, !showEnded)}
        className="justify-self-start text-sm font-medium text-ink underline decoration-brand underline-offset-4"
      >
        {showEnded ? "Hide past placements" : "Show past placements"}
      </Link>
      <PlacementList rows={rows} empty="No coaches placed at this club right now." />
    </DashboardPage>
  );
}
