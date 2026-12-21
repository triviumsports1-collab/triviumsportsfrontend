import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { GenerateInvoiceButton } from "@/components/saas/generate-invoice-button";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import { CLUB_ROLES } from "@/lib/auth/roles";
import type { Invoice, Organization } from "@/lib/api/types";
import { statusLabel } from "@/lib/saas/labels";

export default async function ClubInvoicesPage() {
  await requireRoles(CLUB_ROLES);
  const orgsRes = await springFetch("/api/v1/organizations");
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const org = orgs[0];
  if (!org) {
    return (
      <DashboardPage title="Invoices">
        {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
        <EmptyState title="No club" body="Invoices appear for your club profile." />
      </DashboardPage>
    );
  }
  const response = await springFetch(`/api/v1/organizations/${org.id}/invoices`);
  const invoices = response.ok ? await readJson<Invoice[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Invoices">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <GenerateInvoiceButton organizationId={org.id} />
      {invoices.length === 0 ? (
        <EmptyState title="No invoices yet" body="Create one from approved hours when the period closes." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {invoices.map((invoice) => (
            <li key={invoice.id} className="grid gap-1 px-4 py-3 text-sm">
              <div className="flex justify-between gap-3">
                <span>
                  {invoice.periodStart} → {invoice.periodEnd} · {statusLabel(invoice.status)}
                </span>
                <span className="tabular-nums font-medium">
                  {(invoice.totalCents / 100).toFixed(2)} {invoice.currency}
                </span>
              </div>
              {invoice.deliveryStatus && ["PENDING", "SENDING", "FAILED"].includes(invoice.deliveryStatus) ? (
                <p className="text-ink-muted">Saved. The payment link follows shortly; nothing to do on your side.</p>
              ) : null}
              {invoice.credits?.map((credit) => (
                <p key={credit.id} className="flex justify-between gap-3 text-ink-muted">
                  <span>Credit: {credit.reason}</span>
                  <span className="tabular-nums">
                    −{(credit.amountCents / 100).toFixed(2)} {invoice.currency}
                  </span>
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
