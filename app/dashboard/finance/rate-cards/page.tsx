import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { RateCardManager } from "@/components/saas/rate-card-manager";
import { RateCardsOff } from "@/components/saas/rate-cards-off";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { Organization, RateCard } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/finance/rate-cards");

export const dynamic = "force-dynamic";

export default async function RateCardsPage() {
  const me = await requirePage("/dashboard/finance/rate-cards");
  if (me.features?.rateCards !== true) {
    return (
      <DashboardPage title="Rate cards">
        <RateCardsOff />
      </DashboardPage>
    );
  }
  const [cardsRes, orgsRes] = await Promise.all([springFetch("/api/v1/rate-cards"), springFetch("/api/v1/organizations")]);
  if (!cardsRes.ok || !orgsRes.ok) {
    return (
      <DashboardPage title="Rate cards">
        <LoadError what="rate cards" status={!cardsRes.ok ? cardsRes.status : orgsRes.status} />
      </DashboardPage>
    );
  }
  const cards = await readJson<RateCard[]>(cardsRes);
  const orgs = await readJson<Organization[]>(orgsRes);
  return (
    <DashboardPage title="Rate cards" wide>
      <p className="max-w-3xl text-sm leading-6 text-ink-muted">
        Rate cards set the club and coach rates for new placements. The most specific card wins: a coach at a club,
        then the club, then the coach, then the standard card. Each change starts on a date and needs a second
        Finance person to approve it. Placements on the card rates move to the new rates from that date; placements
        with approved other rates do not.
      </p>
      <RateCardManager cards={cards} clubs={orgs.map(({ id, name }) => ({ id, name }))} />
    </DashboardPage>
  );
}
