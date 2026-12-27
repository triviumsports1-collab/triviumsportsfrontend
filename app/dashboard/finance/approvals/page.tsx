import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { RateApprovals } from "@/components/saas/rate-approvals";
import { RateCardsOff } from "@/components/saas/rate-cards-off";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { RateCard, RateCardVersion, RateRequest } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance/approvals");

export const dynamic = "force-dynamic";

export default async function RateApprovalsPage() {
  const me = await requirePage("/dashboard/finance/approvals");
  if (me.features?.rateCards !== true) {
    return (
      <DashboardPage title="Rate approvals">
        <RateCardsOff />
      </DashboardPage>
    );
  }
  const [versionsRes, requestsRes, cardsRes] = await Promise.all([
    springFetch("/api/v1/rate-cards/versions/pending"),
    springFetch("/api/v1/placements/rate-requests"),
    springFetch("/api/v1/rate-cards"),
  ]);
  const failed = [versionsRes, requestsRes, cardsRes].find((response) => !response.ok);
  if (failed) {
    return (
      <DashboardPage title="Rate approvals">
        <LoadError what="rate approvals" status={failed.status} />
      </DashboardPage>
    );
  }
  const versions = await readJson<RateCardVersion[]>(versionsRes);
  const requests = await readJson<RateRequest[]>(requestsRes);
  const cards = await readJson<RateCard[]>(cardsRes);
  return (
    <DashboardPage title="Rate approvals" wide>
      <p className="max-w-3xl text-sm leading-6 text-ink-muted">
        Rate changes wait here for a second Finance person. You cannot decide a change you proposed or asked for.
        Approving a card change moves the placements shown; approving other rates for a placement applies them from
        its date, or makes the placement if it was waiting.
      </p>
      <RateApprovals versions={versions} requests={requests} cards={cards} />
    </DashboardPage>
  );
}
