import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { NeedsReviewList, ReadinessFlagList } from "@/components/saas/needs-review-list";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { PlacementRequest, ReadinessFlag } from "@/lib/api/types";
import { can, pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops/placements/review");

export const dynamic = "force-dynamic";

/**
 * Placements waiting for Trivium because a readiness check blocked them, and coaches whose required check lapsed
 * while placed (new shifts and clock-ins are held after the grace period).
 */
export default async function NeedsReviewPage() {
  const me = await requirePage("/dashboard/ops/placements/review");
  if (me.features?.placementWorkflow !== true) {
    return (
      <DashboardPage title="Needs review">
        <EmptyState title="Not switched on yet" body="Needs review comes with the placement workflow." />
      </DashboardPage>
    );
  }
  const canDecide = can(me, "placements.change");
  const [requestsRes, flagsRes] = await Promise.all([
    springFetch("/api/v1/placements/requests"),
    springFetch("/api/v1/placements/readiness-flags"),
  ]);
  if (!requestsRes.ok) {
    return (
      <DashboardPage title="Needs review" wide>
        <LoadError what="the requests" status={requestsRes.status} />
      </DashboardPage>
    );
  }
  const requests = await readJson<PlacementRequest[]>(requestsRes);
  const flags = flagsRes.ok ? await readJson<ReadinessFlag[]>(flagsRes) : [];
  return (
    <DashboardPage title="Needs review" wide>
      <section aria-labelledby="waiting" className="grid gap-3">
        <h2 id="waiting" className="text-base font-semibold text-ink">
          Placements waiting ({requests.length})
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          The coach accepted their invitation, but a readiness check blocked the default placement. Nobody has been told
          about a placement yet. Approve it (with a reason while a check still blocks) or cancel it.
        </p>
        {requests.length === 0 ? (
          <EmptyState title="Nothing waiting" body="Blocked default placements show here." />
        ) : (
          <NeedsReviewList requests={requests} canDecide={canDecide} />
        )}
      </section>
      <section aria-labelledby="flags" className="mt-8 grid gap-3">
        <h2 id="flags" className="text-base font-semibold text-ink">
          Readiness flags ({flags.length})
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          A required check stopped passing while the coach is placed. After 14 days, new shifts and clock-ins are held
          until it is renewed or overridden. Hours already recorded are never affected.
        </p>
        {flags.length === 0 ? (
          <EmptyState title="No open flags" body="Coaches whose required checks lapse show here." />
        ) : (
          <ReadinessFlagList flags={flags} canDecide={canDecide} />
        )}
      </section>
    </DashboardPage>
  );
}
