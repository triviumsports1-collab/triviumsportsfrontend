import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { CreditNoteList, FinanceInvoiceList } from "@/components/saas/finance-invoices";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { ReadyToInvoiceList } from "@/components/saas/payments/ready-to-invoice";
import { HistoryMissing } from "@/components/saas/record-history";
import { SearchForm } from "@/components/saas/search-form";
import { loadJson, requirePage } from "@/lib/api/server";
import type { CreditNote, FinanceInvoice, ReadyToInvoice } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { loadFinanceHistory } from "@/lib/saas/finance-history-load";
import { INVOICE_FILTERS, invoiceFilter, matches, type InvoiceFilter } from "@/lib/saas/finance-lists";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { booksToday, momentTimeText } from "@/lib/saas/payment-text";

export const metadata = pageMetadata("/dashboard/finance/invoices");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/finance/invoices";
type Params = { show?: string; q?: string; page?: string };

export default async function FinanceInvoicesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const me = await requirePage("/dashboard/finance/invoices");
  const params = await searchParams;
  const show = invoiceFilter(params.show);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const creditsOn = me.features?.billingCreditNotes === true;
  const manualOn = me.features?.paymentsManual === true;
  const paymentsOn = manualOn || me.features?.paymentsOnline === true;
  const [invoices, credits, ready] = await Promise.all([
    loadJson<FinanceInvoice[]>("/api/v1/finance/invoices"),
    creditsOn ? loadJson<CreditNote[]>("/api/v1/finance/credit-notes") : null,
    paymentsOn ? loadJson<ReadyToInvoice[]>("/api/v1/finance/invoices/ready") : null,
  ]);
  const all = invoices.ok ? invoices.data : [];
  const found = all.filter((row) => matches(q, row.organizationName, row.invoiceNumber));
  const slice = slicePage(show ? found.filter(INVOICE_FILTERS[show].keep) : found, params.page, 25);
  const notes = credits?.ok ? credits.data : [];
  const [invoiceHistory, paymentHistory, creditHistory] = await Promise.all([
    loadFinanceHistory("INVOICE", slice.items.map((row) => row.id)),
    loadFinanceHistory("PAYMENT", slice.items.flatMap((row) => (row.payment ? [row.payment.id] : []))),
    loadFinanceHistory("CREDIT_NOTE", notes.map((row) => row.id)),
  ]);
  const undecided = notes.filter((row) => row.status === "REQUESTED");
  const decided = notes.filter((row) => row.status !== "REQUESTED");
  const filters = (Object.keys(INVOICE_FILTERS) as InvoiceFilter[])
    .map((key) => ({ key, label: INVOICE_FILTERS[key].label, count: found.filter(INVOICE_FILTERS[key].keep).length }))
    // An empty filter is only in the way, except the one that is open.
    .filter(({ key, count }) => count > 0 || key === show);
  return (
    <DashboardPage
      title="Invoices"
      description={`An issued invoice is never edited.${creditsOn ? " A mistake is corrected with a credit, which a second finance person approves." : ""} As of ${momentTimeText(new Date().toISOString())}.`}
      wide
    >
      {ready && !ready.ok ? <LoadError what="the clubs that are ready to invoice" status={ready.status} /> : null}
      {ready?.ok ? (
        <section id="ready" className="grid scroll-mt-20 gap-3">
          <h2 className="text-lg font-semibold">Ready to invoice</h2>
          {ready.data.length === 0 ? <p className="text-sm text-ink-muted">Every approved hour is on an invoice.</p> : null}
          <ReadyToInvoiceList rows={ready.data} />
        </section>
      ) : null}
      {credits && !credits.ok ? <LoadError what="the credits" status={credits.status} /> : null}
      {notes.length > 0 ? (
        <section id="credits" className="grid scroll-mt-20 gap-3">
          <h2 className="text-lg font-semibold">Credits</h2>
          {undecided.length > 0 ? (
            <CreditNoteList rows={undecided} history={creditHistory.of} />
          ) : (
            <p className="text-sm text-ink-muted">No credit is waiting for approval.</p>
          )}
          {decided.length > 0 ? (
            <Disclosure label={`Decided credits (${decided.length})`}>
              <CreditNoteList rows={decided} history={creditHistory.of} />
            </Disclosure>
          ) : null}
        </section>
      ) : null}
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Club invoices</h2>
        {!invoices.ok ? <LoadError what="the invoices" status={invoices.status} /> : null}
        {all.length > 0 ? (
          <>
            <SearchForm q={q} placeholder="Club or invoice number" keep={{ show }} />
            <FilterLinks
              label="Which invoices"
              links={[
                { href: withQuery(PATH, { q }), label: "All", count: found.length, active: !show },
                ...filters.map(({ key, label, count }) => ({ href: withQuery(PATH, { q, show: key }), label, count, active: show === key })),
              ]}
            />
          </>
        ) : null}
        {invoiceHistory.failed || paymentHistory.failed || creditHistory.failed ? <HistoryMissing /> : null}
        {invoices.ok && slice.total === 0 ? (
          <EmptyState
            title={all.length === 0 ? "No invoices yet" : "No invoices match"}
            body={
              all.length === 0 ? "Invoices appear here once a club's approved hours are invoiced." : "Try another search or filter."
            }
          />
        ) : null}
        {slice.items.length > 0 ? (
          <FinanceInvoiceList
            rows={slice.items}
            creditsOn={creditsOn}
            payments={paymentsOn ? { manualOn, today: booksToday() } : null}
            history={{ ...invoiceHistory.of, ...paymentHistory.of }}
          />
        ) : null}
        <Pager slice={slice} label="Pages of invoices" href={(page) => withQuery(PATH, { q, show, page: page > 1 ? page : undefined })} />
        {all.length >= 200 ? <p className="text-sm text-ink-muted">Only the latest 200 invoices are listed.</p> : null}
      </section>
    </DashboardPage>
  );
}
