import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { GenerateInvoiceButton } from "@/components/saas/generate-invoice-button";
import { LoadError } from "@/components/saas/load-error";
import { PayOnlineButton } from "@/components/saas/payments/pay-online-button";
import { PaymentRefresher } from "@/components/saas/payments/payment-refresher";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import { CLUB_ROLES } from "@/lib/auth/roles";
import type { Invoice, Organization } from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { clubInvoiceState, dayText, invoiceName, stillConfirming, type InvoiceTone } from "@/lib/saas/payment-text";

export const dynamic = "force-dynamic";

const PATH = "/dashboard/club/invoices";

const TONE: Record<InvoiceTone, string> = {
  due: "border-brand bg-canvas text-ink",
  late: "border-red-200 bg-red-50 text-red-800",
  waiting: "border-line bg-canvas text-ink",
  done: "border-line bg-white text-ink",
  quiet: "border-line bg-white text-ink-muted",
};

export default async function ClubInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string | string[]; paid?: string | string[] }>;
}) {
  const me = await requireRoles(CLUB_ROLES);
  const params = await searchParams;
  const orgsRes = await springFetch("/api/v1/organizations");
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const org = orgs.find((candidate) => candidate.id === params.org) ?? orgs[0];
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
  const online = me.features?.paymentsOnline === true;
  // Once payments are on, Trivium issues the invoices.
  const triviumIssues = online || me.features?.paymentsManual === true;
  // The payment page sends people back with the invoice they paid. That alone proves nothing: we wait for the API.
  const confirming = invoices.find((invoice) => invoice.id === params.paid && stillConfirming(invoice.payment))?.id;
  const waiting = invoices.some((invoice) => clubInvoiceState(invoice).tone === "waiting");
  return (
    <DashboardPage title="Invoices">
      <ClubSwitcher clubs={orgs} current={org.id} path={PATH} />
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {confirming || waiting ? <PaymentRefresher confirming={Boolean(confirming)} /> : null}
      {triviumIssues ? null : <GenerateInvoiceButton organizationId={org.id} />}
      {invoices.length === 0 ? (
        loadFailed ? null : (
          <EmptyState
            title="No invoices yet"
            body={
              triviumIssues
                ? "Trivium sends an invoice for the hours you approve. It appears here."
                : "Create one from approved hours when the period closes."
            }
          />
        )
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {invoices.map((invoice) => (
            <InvoiceRow key={invoice.id} invoice={invoice} online={online} confirming={invoice.id === confirming} />
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}

function InvoiceRow({ invoice, online, confirming }: { invoice: Invoice; online: boolean; confirming: boolean }) {
  const state = clubInvoiceState(invoice);
  const name = invoiceName(invoice);
  const credited = invoice.creditedCents ?? 0;
  const owed = formatMinor(invoice.balanceCents, invoice.currency);
  return (
    <li className="grid gap-3 px-4 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-base font-semibold">{name}</h2>
          {invoice.invoiceNumber ? (
            <p className="text-ink-muted">
              Hours from {dayText(invoice.periodStart)} to {dayText(invoice.periodEnd)}
            </p>
          ) : null}
        </div>
        <div className="grid justify-items-start gap-1 sm:justify-items-end">
          <span className="text-lg font-semibold tabular-nums">
            {state.payable ? owed : formatMinor(invoice.totalCents, invoice.currency)}
          </span>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${TONE[state.tone]}`}>{state.label}</span>
        </div>
      </div>
      {state.payable && invoice.dueOn ? <p>Due {dayText(invoice.dueOn)}</p> : null}
      {state.note ? <p className="text-ink-muted">{state.note}</p> : null}
      {credited > 0 ? (
        <dl className="grid gap-1 text-ink-muted">
          <Amount label="Invoice total" value={formatMinor(invoice.totalCents, invoice.currency)} />
          {invoice.credits?.map((credit) => (
            <Amount
              key={credit.id}
              label={`Credit: ${credit.reason}`}
              value={`−${formatMinor(credit.amountCents, invoice.currency)}`}
            />
          ))}
          {state.payable ? <Amount label="Left to pay" value={owed} /> : null}
        </dl>
      ) : null}
      {!online && invoice.deliveryStatus && ["PENDING", "SENDING", "FAILED"].includes(invoice.deliveryStatus) ? (
        <p className="text-ink-muted">Saved. The payment link follows shortly; nothing to do on your side.</p>
      ) : null}
      {online && state.payable && !confirming ? (
        <>
          <PayOnlineButton invoiceId={invoice.id} label={`Pay ${owed} online`} about={name} />
          {invoice.invoiceNumber ? (
            <p className="text-xs text-ink-muted">
              Paying by bank transfer or check instead? Write {invoice.invoiceNumber} on it and it is marked as paid once it
              arrives.
            </p>
          ) : null}
        </>
      ) : null}
    </li>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
