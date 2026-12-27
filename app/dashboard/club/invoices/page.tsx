import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { GenerateInvoiceButton } from "@/components/saas/generate-invoice-button";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { Pager } from "@/components/saas/pager";
import { ClubInvoice } from "@/components/saas/payments/club-invoice";
import { PaymentRefresher } from "@/components/saas/payments/payment-refresher";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Invoice } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { clubInvoiceState, stillConfirming } from "@/lib/saas/payment-text";

export const metadata = pageMetadata("/dashboard/club/invoices");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/club/invoices";
const PAGE_SIZE = 20;
/** Under way counts as open: the money has not arrived yet. */
const OPEN_TONES: readonly string[] = ["due", "late", "waiting"];

type Query = Record<"org" | "paid" | "view" | "page", string | string[] | undefined>;

export default async function ClubInvoicesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/club/invoices");
  const params = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/invoices", params.org);
  if (!club) return <NoClub title="Invoices" failed={failed} />;
  const loaded = await loadJson<Invoice[]>(`/api/v1/organizations/${club.id}/invoices`);
  const invoices = loaded.ok ? loaded.data : [];
  const online = me.features?.paymentsOnline === true;
  // Once payments are on, Trivium issues the invoices.
  const triviumIssues = online || me.features?.paymentsManual === true;
  // The payment page sends people back with the invoice they paid. That alone proves nothing: we wait for the API.
  const confirming = invoices.find((invoice) => invoice.id === params.paid && stillConfirming(invoice.payment))?.id;
  const waiting = invoices.some((invoice) => clubInvoiceState(invoice).tone === "waiting");
  const open = invoices.filter((invoice) => OPEN_TONES.includes(clubInvoiceState(invoice).tone));
  const paid = invoices.filter((invoice) => invoice.status === "PAID");
  const view = params.view === "open" || params.view === "paid" ? params.view : undefined;
  const slice = slicePage(view === "open" ? open : view === "paid" ? paid : invoices, params.page, PAGE_SIZE);
  const href = (next: string | undefined, page?: number) =>
    withQuery(PATH, { org: club.id, view: next, page: page && page > 1 ? page : undefined });
  return (
    <DashboardPage
      title="Invoices"
      description={`What ${club.name} owes for approved hours, and what is paid.`}
      actions={triviumIssues ? null : <GenerateInvoiceButton organizationId={club.id} />}
    >
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {confirming || waiting ? <PaymentRefresher confirming={Boolean(confirming)} /> : null}
      {!loaded.ok ? (
        <LoadError what="your invoices" status={loaded.status} />
      ) : invoices.length === 0 ? (
        <EmptyState
          title="No invoices yet"
          body={
            triviumIssues
              ? "Trivium sends an invoice for the hours you approve. It appears here."
              : "Create one from approved hours when the period closes."
          }
        />
      ) : (
        <>
          <FilterLinks
            label="Which invoices"
            links={[
              { href: href(undefined), label: "All", count: invoices.length, active: !view },
              { href: href("open"), label: "Open", count: open.length, active: view === "open" },
              { href: href("paid"), label: "Paid", count: paid.length, active: view === "paid" },
            ]}
          />
          {slice.total === 0 ? (
            <EmptyState
              title={view === "open" ? "Nothing to pay" : "Nothing paid yet"}
              body={view === "open" ? "Every invoice is settled." : "Invoices move here once they are paid."}
            />
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
              {slice.items.map((invoice) => (
                <li key={invoice.id} className="px-4 py-4">
                  <ClubInvoice
                    invoice={invoice}
                    online={online}
                    confirming={invoice.id === confirming}
                    href={withQuery(`${PATH}/${invoice.id}`, { org: club.id })}
                  />
                </li>
              ))}
            </ul>
          )}
          <Pager slice={slice} label="Pages of invoices" href={(page) => href(view, page)} />
        </>
      )}
    </DashboardPage>
  );
}
