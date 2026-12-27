import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { FailedEventList, PaymentProblemList } from "@/components/saas/payments/payment-problem-list";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PaymentProblems } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance/payment-problems");

export const dynamic = "force-dynamic";

export default async function PaymentProblemsPage() {
  await requirePage("/dashboard/finance/payment-problems");
  const loaded = await loadJson<PaymentProblems>("/api/v1/finance/payment-exceptions");
  if (!loaded.ok) {
    return (
      <DashboardPage title="Payment problems" wide>
        <LoadError what="payment problems" status={loaded.status} />
      </DashboardPage>
    );
  }
  const { problems, failedEvents } = loaded.data;
  const open = problems.filter((problem) => problem.open);
  const closed = problems.filter((problem) => !problem.open);
  return (
    <DashboardPage title="Payment problems" wide>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Money that needs a person: payments that arrived twice or with the wrong amount, refunds and disputes. Nothing here
        is corrected automatically.
      </p>
      {open.length === 0 ? (
        <EmptyState title="Nothing to look at" body="Problems appear here, and finance gets an email." />
      ) : (
        <PaymentProblemList rows={open} />
      )}
      {failedEvents.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Updates that could not be processed</h2>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted">
            Messages from the payment provider. They are tried again automatically a few times; until one goes through, an
            invoice may look unpaid.
          </p>
          <FailedEventList rows={failedEvents} />
        </section>
      ) : null}
      {closed.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Dealt with</h2>
          <PaymentProblemList rows={closed} />
        </section>
      ) : null}
    </DashboardPage>
  );
}
