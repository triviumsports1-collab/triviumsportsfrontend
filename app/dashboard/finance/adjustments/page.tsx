import { AdjustmentList } from "@/components/saas/adjustment-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { ProposeAdjustmentForm } from "@/components/saas/propose-adjustment-form";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { PayAdjustment } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance/adjustments");

export const dynamic = "force-dynamic";

export default async function AdjustmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ timesheet?: string | string[] }>;
}) {
  const me = await requirePage("/dashboard/finance/adjustments");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Adjustments">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const { timesheet } = await searchParams;
  const response = await springFetch("/api/v1/finance/adjustments");
  let loadFailed: number | null = null;
  const rows = response.ok ? await readJson<PayAdjustment[]>(response) : [];
  loadFailed ??= failedStatus(response);
  const waiting = rows.filter((row) => row.status === "PROPOSED");
  const decided = rows.filter((row) => row.status !== "PROPOSED");
  return (
    <DashboardPage title="Adjustments" wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Corrections never change a recorded entry. Each one is a new line in the current open period, worked out by the
        system from the ledger, and counts only after a second finance person approves it. A negative balance is held
        for finance to decide; nothing is deducted automatically.
      </p>
      <ProposeAdjustmentForm defaultTimesheetId={typeof timesheet === "string" ? timesheet : undefined} />
      <h2 className="text-lg font-semibold">Waiting for approval</h2>
      {waiting.length === 0 ? (
        <EmptyState title="Nothing waiting" body="Proposed corrections appear here." />
      ) : (
        <AdjustmentList rows={waiting} canDecide />
      )}
      <h2 className="text-lg font-semibold">Decided</h2>
      {decided.length === 0 ? (
        <EmptyState title="None yet" body="Approved and rejected corrections are kept here." />
      ) : (
        <AdjustmentList rows={decided} canDecide={false} />
      )}
    </DashboardPage>
  );
}
