import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { StubCheckoutButtons } from "@/components/saas/payments/stub-checkout-buttons";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { PaymentStatus } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formatMinor } from "@/lib/saas/money";

export const metadata = pageMetadata("/dashboard/club/invoices/test-checkout");

export const dynamic = "force-dynamic";

type StubSession = { organizationId: string; invoiceId: string; amountMinor: number; currency: string; status: PaymentStatus };

/** Stands in for the payment provider's page on a developer's machine. Everywhere else the API answers 404. */
export default async function TestCheckoutPage({ searchParams }: { searchParams: Promise<{ session?: string | string[] }> }) {
  await requirePage("/dashboard/club/invoices/test-checkout");
  const { session } = await searchParams;
  if (typeof session !== "string") notFound();
  const response = await springFetch(`/api/v1/stub-checkout/${encodeURIComponent(session)}`);
  if ([400, 403, 404].includes(response.status)) notFound();
  const checkout = await readJson<StubSession>(response);
  const back = `/dashboard/club/invoices?org=${checkout.organizationId}`;
  const usable = checkout.status === "OPEN" || checkout.status === "PROCESSING";
  return (
    <DashboardPage title="Test payment page">
      <p className="max-w-xl text-sm leading-6 text-ink-muted">
        This page stands in for the payment provider while testing. No money moves.
      </p>
      <p className="text-3xl font-semibold tabular-nums">{formatMinor(checkout.amountMinor, checkout.currency)}</p>
      {usable ? (
        <StubCheckoutButtons
          session={session}
          organizationId={checkout.organizationId}
          invoiceId={checkout.invoiceId}
          processing={checkout.status === "PROCESSING"}
        />
      ) : (
        <p className="text-sm">This payment page is no longer open.</p>
      )}
      <Link href={back} className="inline-flex min-h-11 items-center font-medium underline decoration-brand underline-offset-4">
        Back to invoices
      </Link>
    </DashboardPage>
  );
}
