import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { CreditNoteList, FinanceInvoiceList } from "@/components/saas/finance-invoices";
import { LoadError } from "@/components/saas/load-error";
import { ReadyToInvoiceList } from "@/components/saas/payments/ready-to-invoice";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { CreditNote, FinanceInvoice, ReadyToInvoice } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance/invoices");

export const dynamic = "force-dynamic";

export default async function FinanceInvoicesPage() {
  const me = await requirePage("/dashboard/finance/invoices");
  const creditsOn = me.features?.billingCreditNotes === true;
  const manualOn = me.features?.paymentsManual === true;
  const paymentsOn = manualOn || me.features?.paymentsOnline === true;
  const [invoicesRes, creditsRes, readyRes] = await Promise.all([
    springFetch("/api/v1/finance/invoices"),
    creditsOn ? springFetch("/api/v1/finance/credit-notes") : Promise.resolve(null),
    paymentsOn ? springFetch("/api/v1/finance/invoices/ready") : Promise.resolve(null),
  ]);
  let loadFailed: number | null = null;
  const invoices = invoicesRes.ok ? await readJson<FinanceInvoice[]>(invoicesRes) : [];
  loadFailed ??= failedStatus(invoicesRes);
  const credits = creditsRes?.ok ? await readJson<CreditNote[]>(creditsRes) : [];
  loadFailed ??= failedStatus(creditsRes);
  const ready = readyRes?.ok ? await readJson<ReadyToInvoice[]>(readyRes) : [];
  loadFailed ??= failedStatus(readyRes);
  // The API uses the same zone to refuse future payment dates.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  return (
    <DashboardPage title="Invoices" wide>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        {creditsOn
          ? "An issued invoice is never edited. A credit is its own record and counts once a second finance person approves it. It does not refund money or change coach pay: make the refund separately."
          : "The latest club invoices and whether each one reached the payment provider."}
      </p>
      {paymentsOn ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Ready to invoice</h2>
          {ready.length === 0 ? <p className="text-sm text-ink-muted">Every approved hour is on an invoice.</p> : null}
          <ReadyToInvoiceList rows={ready} />
        </section>
      ) : null}
      {creditsOn && credits.length > 0 ? (
        <>
          <h2 className="text-lg font-semibold">Credits</h2>
          <CreditNoteList rows={credits} />
        </>
      ) : null}
      <h2 className="text-lg font-semibold">Club invoices</h2>
      {invoices.length === 0 ? (
        <EmptyState title="No invoices yet" body="Invoices appear here once a club's approved hours are invoiced." />
      ) : (
        <FinanceInvoiceList rows={invoices} creditsOn={creditsOn} payments={paymentsOn ? { manualOn, today } : null} />
      )}
    </DashboardPage>
  );
}
