import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Organization, PayrollRun } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor } from "@/lib/saas/money";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { remittanceBadge } from "@/lib/saas/status";

export const metadata = pageMetadata("/dashboard/finance/remittance");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/remittance";

export default async function RemittancePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requirePage("/dashboard/finance/remittance");
  const { page } = await searchParams;
  const [runs, clubs] = await Promise.all([
    loadJson<PayrollRun[]>("/api/v1/payroll/runs"),
    loadJson<Organization[]>("/api/v1/organizations"),
  ]);
  const names = new Map(clubs.ok ? clubs.data.map((club) => [club.id, club.name]) : []);
  const slice = slicePage(runs.ok ? runs.data : [], page, 25);
  return (
    <DashboardPage
      title="Remittance history"
      description={
        me.features?.payPayouts === true
          ? "Coach pay recorded when a club paid an invoice, before payouts. New hours are paid through Payouts and do not appear here. Nothing on this page moves money."
          : "Coach pay recorded each time a club pays an invoice. Pay the coaches outside this system: nothing on this page moves money."
      }
      wide
    >
      {!clubs.ok ? <LoadError what="the club names" status={clubs.status} /> : null}
      {!runs.ok ? <LoadError what="the remittance history" status={runs.status} /> : null}
      {runs.ok && slice.total === 0 ? (
        <EmptyState title="Nothing recorded" body="Rows appear here when a club pays an invoice for hours that are not in the pay ledger." />
      ) : null}
      {slice.items.length > 0 ? (
        <DataTable label="Remittance history" columns={[{ label: "Club" }, { label: "Status" }, { label: "Coach pay", right: true }]}>
          {slice.items.map((run) => (
            <tr key={run.id} className="border-b border-line last:border-0">
              <td className="px-4 py-3 font-medium">{names.get(run.organizationId) ?? "Club"}</td>
              <td className="px-4 py-3">
                <StatusBadge {...remittanceBadge(run.status)} />
              </td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMinor(run.totalPayCents, run.currency)}</td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      <Pager slice={slice} label="Pages of remittance history" href={(next) => withQuery(PATH, { page: next > 1 ? next : undefined })} />
    </DashboardPage>
  );
}
