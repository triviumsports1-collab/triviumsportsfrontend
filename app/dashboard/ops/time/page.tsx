import { ClubDigestDraft } from "@/components/saas/club-digest-draft";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { OpsTimeQueue } from "@/components/saas/ops-time-queue";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import type { TimeException } from "@/lib/api/types";
import { OPS_ROLES } from "@/lib/auth/roles";

/** Roles that decide hours. PLATFORM_ADMIN manages the platform but does not decide hours. */
const DECIDERS: readonly string[] = ["TRIVIUM_OPS", "ADMIN", "SUPER_ADMIN"];

export const dynamic = "force-dynamic";

export default async function OpsTimePage() {
  const me = await requireRoles(OPS_ROLES);
  if (!DECIDERS.includes(me.role)) {
    return (
      <DashboardPage title="Time">
        <EmptyState title="Not available for your role" body="The time queue is handled by Trivium operations." />
      </DashboardPage>
    );
  }
  const response = await springFetch("/api/v1/ops/time/exceptions");
  let loadFailed: number | null = null;
  const items = response.ok ? await readJson<TimeException[]>(response) : [];
  loadFailed ??= failedStatus(response);
  const canDecide = me.features?.timeReviewWorkflow === true;
  const aiDrafts = me.features?.aiDrafts === true;
  const clubs = [...new Map(items.map((item) => [item.organizationId, item.organizationName ?? "Club"]))].map(
    ([id, name]) => ({ id, name }),
  );
  return (
    <DashboardPage title="Time" wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Hours that need a person: disputes, entries a club has not reviewed in time, flagged entries and clocks left
        running. Every decision needs a reason, is recorded, and is shared with the club and coach.
      </p>
      {!canDecide ? (
        <p className="max-w-2xl rounded-xl border border-line bg-white px-4 py-3 text-sm">
          The review workflow is not switched on yet, so this list is read-only.
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState title="Nothing waiting" body="No disputes, overdue entries, flagged entries or open clocks." />
      ) : (
        <OpsTimeQueue items={items} canDecide={canDecide} aiDrafts={aiDrafts} />
      )}
      {aiDrafts ? <ClubDigestDraft clubs={clubs} /> : null}
    </DashboardPage>
  );
}
