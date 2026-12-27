import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { LoadError } from "@/components/saas/load-error";
import { ClubInvoice } from "@/components/saas/payments/club-invoice";
import { PaymentRefresher } from "@/components/saas/payments/payment-refresher";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Invoice, PageResponse, Timesheet } from "@/lib/api/types";
import { can, canInClub, pageMetadata } from "@/lib/auth/access";
import { personLabel } from "@/lib/saas/labels";
import { formatMinor } from "@/lib/saas/money";
import { withQuery } from "@/lib/saas/paging";
import { clubInvoiceState, invoiceName, momentText } from "@/lib/saas/payment-text";
import { formatDateRange, formatDuration } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/club/invoices/[id]");

export const dynamic = "force-dynamic";

const LIST = "/dashboard/club/invoices";

/** One invoice with the hours behind it. The API decides whose invoice it is. */
export default async function ClubInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage("/dashboard/club/invoices/[id]");
  const { id } = await params;
  const loaded = await loadJson<Invoice>(`/api/v1/invoices/${encodeURIComponent(id)}`);
  if (!loaded.ok) {
    return (
      <DashboardPage title="Invoice">
        {/* A made-up id in the address is refused as a bad request. */}
        <LoadError what="this invoice" status={loaded.status === 400 ? 404 : loaded.status} />
        <BackLink href={LIST} />
      </DashboardPage>
    );
  }
  const invoice = loaded.data;
  const lines = invoice.lines ?? [];
  // Billing accounts may see what was invoiced, but not the hours themselves: the API refuses them the list.
  const seesHours = can(me, "hours.review") && canInClub(me, invoice.organizationId, "manage");
  const hours = seesHours && lines.length > 0 ? await invoicedHours(invoice) : new Map<string, Timesheet>();
  const known = lines.some((line) => hours.has(line.timesheetId));
  const minutes = lines.reduce((sum, line) => sum + line.minutesWorked, 0);
  return (
    <DashboardPage
      title={invoiceName(invoice)}
      description={
        invoice.issuedAt
          ? `Sent ${momentText(invoice.issuedAt)}, for ${formatDuration(minutes)} of approved hours.`
          : `For ${formatDuration(minutes)} of approved hours.`
      }
    >
      {clubInvoiceState(invoice).tone === "waiting" ? <PaymentRefresher confirming={false} /> : null}
      <section aria-label="Payment" className="rounded-2xl border border-line bg-white p-4">
        <ClubInvoice invoice={invoice} online={me.features?.paymentsOnline === true} confirming={false} />
      </section>
      {lines.length > 0 ? (
        <div className="grid gap-3">
          <h2 className="text-lg font-semibold">
            Hours on this invoice
          </h2>
          <DataTable
            label="Hours on this invoice"
            columns={[{ label: known ? "Coach" : "Entry" }, { label: "Hours", right: true }, { label: "Amount", right: true }]}
          >
            {lines.map((line, index) => {
              const entry = hours.get(line.timesheetId);
              return (
                <tr key={line.id} className="border-b border-line align-top">
                  <td className="px-4 py-3">
                    {entry ? personLabel(entry.coachDisplayName) : `Entry ${index + 1}`}
                    {entry ? <span className="block text-ink-muted">{formatDateRange(entry.periodStart, entry.periodEnd)}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    {formatDuration(line.minutesWorked)}
                    <span className="block text-ink-muted">{formatMinor(line.billCentsPerHour, invoice.currency)}/h</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMinor(line.amountCents, invoice.currency)}</td>
                </tr>
              );
            })}
            <tr className="font-semibold">
              <td className="px-4 py-3">Total</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatDuration(minutes)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatMinor(invoice.totalCents, invoice.currency)}</td>
            </tr>
          </DataTable>
        </div>
      ) : null}
      <BackLink href={withQuery(LIST, { org: invoice.organizationId })} />
    </DashboardPage>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className={`inline-flex min-h-11 items-center text-sm ${textLink}`}>
      All invoices
    </Link>
  );
}

/** Coach and day of each invoiced entry. Only adds detail: without it the table still has every amount. */
async function invoicedHours(invoice: Invoice): Promise<Map<string, Timesheet>> {
  const loaded = await loadJson<PageResponse<Timesheet>>(
    withQuery(`/api/v1/organizations/${invoice.organizationId}/timesheets/search`, {
      status: "LOCKED",
      from: invoice.periodStart,
      to: invoice.periodEnd,
      size: 100,
    }),
  );
  return new Map(loaded.ok ? loaded.data.content.map((row) => [row.id, row]) : []);
}
