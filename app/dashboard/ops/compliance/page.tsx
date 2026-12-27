import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsVisaRow } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops/compliance");

export default async function OpsCompliancePage() {
  await requirePage("/dashboard/ops/compliance");
  const rows = await readJson<OpsVisaRow[]>(await springFetch("/api/v1/ops/visa-snapshots"));
  const disclaimer =
    rows[0]?.disclaimer ??
    "Trivium Sports is not a law firm and does not provide legal advice. Consult licensed immigration counsel.";
  return (
    <DashboardPage title="Compliance & visas">
      <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink-muted">{disclaimer}</p>
      {rows.length === 0 ? (
        <EmptyState
          title="No timelines yet"
          body="Coaches save work-authorization dates from their dashboard. Alerts flag dates within 90 days."
        />
      ) : (
        <DataTable label="Work authorization" columns={[{ label: "Coach" }, { label: "Status" }, { label: "Authorized now" }, { label: "Status expires" }, { label: "EAD expires" }, { label: "Alert" }]}>
              {rows.map((row) => (
                <tr key={row.userId} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <p>{row.email || "Coach without an email"}</p>
                  </td>
                  <td className="px-4 py-3">
                    {row.currentStatus ?? "—"} → {row.targetPathway ?? "—"}
                  </td>
                  <td className="px-4 py-3">{row.workAuthorizedNow ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 tabular-nums">{row.statusExpiresOn ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{row.eadExpiresOn ?? "—"}</td>
                  <td className="px-4 py-3">{row.alert ? "Due within 90 days" : "On track"}</td>
                </tr>
              ))}
            </DataTable>
      )}
    </DashboardPage>
  );
}
