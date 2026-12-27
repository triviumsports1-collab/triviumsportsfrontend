import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { FailedEventList, PaymentProblemList } from "@/components/saas/payments/payment-problem-list";
import { HistoryMissing } from "@/components/saas/record-history";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PaymentProblems } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { loadFinanceHistory } from "@/lib/saas/finance-history-load";
import { momentTimeText } from "@/lib/saas/payment-text";

export const metadata = pageMetadata("/dashboard/finance/payment-problems");

export const dynamic = "force-dynamic";

export default async function PaymentProblemsPage() {
  await requirePage("/dashboard/finance/payment-problems");
  const loaded = await loadJson<PaymentProblems>("/api/v1/finance/payment-exceptions");
  const { problems, failedEvents } = loaded.ok ? loaded.data : { problems: [], failedEvents: [] };
  const history = await loadFinanceHistory("PAYMENT_EXCEPTION", problems.map((problem) => problem.id));
  const open = problems.filter((problem) => problem.open);
  const closed = problems.filter((problem) => !problem.open);
  return (
    <DashboardPage
      title="Payment problems"
      description={`Money that needs a person: payments that arrived twice or with the wrong amount, refunds and disputes. Nothing here is corrected automatically. As of ${momentTimeText(new Date().toISOString())}.`}
      wide
    >
      {!loaded.ok ? <LoadError what="payment problems" status={loaded.status} /> : null}
      {history.failed ? <HistoryMissing /> : null}
      {loaded.ok && open.length === 0 ? (
        <EmptyState title="Nothing to look at" body="Problems appear here, and finance gets an email." />
      ) : null}
      {open.length > 0 ? <PaymentProblemList rows={open} history={history.of} /> : null}
      {failedEvents.length > 0 ? (
        <section id="updates" className="grid scroll-mt-20 gap-3">
          <h2 className="text-lg font-semibold">Updates that could not be processed</h2>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted">
            Messages from the payment provider. They are tried again automatically a few times; until one goes through, an
            invoice may look unpaid.
          </p>
          <FailedEventList rows={failedEvents} />
        </section>
      ) : null}
      {closed.length > 0 ? (
        <Disclosure label={`Dealt with (${closed.length})`}>
          <PaymentProblemList rows={closed} history={history.of} />
        </Disclosure>
      ) : null}
    </DashboardPage>
  );
}
