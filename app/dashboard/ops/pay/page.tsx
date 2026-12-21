import { AdjustmentList } from "@/components/saas/adjustment-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { ProposeAdjustmentForm } from "@/components/saas/propose-adjustment-form";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import type { PayAdjustment } from "@/lib/api/types";
import { OPS_ROLES } from "@/lib/auth/roles";

/** Ops may propose pay corrections; only Trivium finance approves them. */
const PROPOSERS: readonly string[] = ["TRIVIUM_OPS", "ADMIN", "SUPER_ADMIN"];

export const dynamic = "force-dynamic";

export default async function OpsPayPage() {
  const me = await requireRoles(OPS_ROLES);
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Pay corrections">
        <LedgerOff />
      </DashboardPage>
    );
  }
  if (!PROPOSERS.includes(me.role)) {
    return (
      <DashboardPage title="Pay corrections">
        <EmptyState title="Not available for your role" body="Pay corrections are proposed by Trivium operations." />
      </DashboardPage>
    );
  }
  const response = await springFetch("/api/v1/finance/adjustments");
  let loadFailed: number | null = null;
  const rows = response.ok ? await readJson<PayAdjustment[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Pay corrections" wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        When a club reports a mistake on hours that are already approved, propose a correction here with the reason.
        Trivium finance approves it; the coach sees it with your reason.
      </p>
      <ProposeAdjustmentForm />
      {rows.length === 0 ? (
        <EmptyState title="No corrections yet" body="Proposed and decided corrections appear here." />
      ) : (
        <AdjustmentList rows={rows} canDecide={false} />
      )}
    </DashboardPage>
  );
}
