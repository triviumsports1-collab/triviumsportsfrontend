import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { PayrollRun } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance");

/** These rows are records. No status here means money was moved by this system. */
const STATUS_TEXT: Record<PayrollRun["status"], string> = {
  PENDING: "Recorded, pay outside the system",
  PROCESSED: "Recorded as processed (no money moved here)",
  FAILED: "Needs attention",
};

export default async function FinancePage() {
  const me = await requirePage("/dashboard/finance");
  const response = await springFetch("/api/v1/payroll/runs");
  let loadFailed: number | null = null;
  const runs = response.ok ? await readJson<PayrollRun[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Remittance runs">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm text-ink-muted">
        Live money movement stays off until dual-control flags and MFA are enabled on the API.
        {me.features?.payPayouts === true
          ? " Hours recorded in the pay ledger are paid through Payouts and no longer create a run here."
          : ""}
      </p>
      {runs.length === 0 ? (
        <EmptyState title="No runs yet" body="Paid club invoices create remittance rows at coach pay amounts." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {runs.map((run) => (
            <li key={run.id} className="flex justify-between px-4 py-3 text-sm">
              <span>{STATUS_TEXT[run.status]}</span>
              <span className="tabular-nums">
                {(run.totalPayCents / 100).toFixed(2)} {run.currency}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
