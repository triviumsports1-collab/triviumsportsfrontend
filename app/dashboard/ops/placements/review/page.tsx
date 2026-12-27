import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { NeedsReviewList, ReadinessFlagList } from "@/components/saas/needs-review-list";
import { loadJson, requirePage } from "@/lib/api/server";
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
      <DashboardPage title="Placement review">
        <EmptyState title="Not switched on yet" body="Placement review comes with the placement workflow." />
      </DashboardPage>
    );
  }
  const canDecide = can(me, "placements.change");
  const [requests, flags] = await Promise.all([
    loadJson<PlacementRequest[]>("/api/v1/placements/requests"),
    loadJson<ReadinessFlag[]>("/api/v1/placements/readiness-flags"),
  ]);
  const count = (loaded: { ok: boolean; data?: unknown[] }) => (loaded.ok && loaded.data ? ` (${loaded.data.length})` : "");
  return (
    <DashboardPage title="Placement review" description="Placements and coaches that a readiness check is holding back." wide>
      <section aria-labelledby="waiting" className="grid gap-3">
        <h2 id="waiting" className="text-lg font-semibold">
          Blocked placements{count(requests)}
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          The coach accepted the invitation, but a check blocked the placement in it. Nobody has been told about a
          placement yet. Approve it, with a reason while a check still blocks, or cancel it.
        </p>
        {!requests.ok ? (
          <LoadError what="the blocked placements" status={requests.status} />
        ) : requests.data.length === 0 ? (
          <EmptyState title="Nothing is blocked" body="Placements that a check blocks appear here." />
        ) : (
          <NeedsReviewList requests={requests.data} canDecide={canDecide} />
        )}
      </section>
      <section aria-labelledby="flags" className="grid gap-3 pt-2">
        <h2 id="flags" className="scroll-mt-20 text-lg font-semibold">
          Lapsed checks{count(flags)}
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          A required check stopped passing while the coach is placed. After 14 days, new shifts and clock-ins are held
          until it is renewed or overridden. Hours already recorded are never affected.
        </p>
        {!flags.ok ? (
          <LoadError what="the lapsed checks" status={flags.status} />
        ) : flags.data.length === 0 ? (
          <EmptyState title="No lapsed checks" body="Placed coaches whose required check runs out appear here." />
        ) : (
          <ReadinessFlagList flags={flags.data} canDecide={canDecide} />
        )}
      </section>
    </DashboardPage>
  );
}
