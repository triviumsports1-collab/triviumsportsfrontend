import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LedgerOff } from "@/components/saas/ledger-off";
import { LoadError } from "@/components/saas/load-error";
import { RateForm } from "@/components/saas/rate-form";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsPlacement, Organization, PlacementRate } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { personLabel, statusLabel } from "@/lib/saas/labels";
import { formatRate } from "@/lib/saas/money";

export const metadata = pageMetadata("/dashboard/finance/rates");

export const dynamic = "force-dynamic";

export default async function RatesPage() {
  const me = await requirePage("/dashboard/finance/rates");
  if (me.features?.payLedger !== true) {
    return (
      <DashboardPage title="Rates">
        <LedgerOff />
      </DashboardPage>
    );
  }
  const [orgsRes, placementsRes] = await Promise.all([
    springFetch("/api/v1/organizations"),
    springFetch("/api/v1/placements"),
  ]);
  if (!orgsRes.ok || !placementsRes.ok) {
    return (
      <DashboardPage title="Rates">
        <LoadError what="placements" status={!placementsRes.ok ? placementsRes.status : orgsRes.status} />
      </DashboardPage>
    );
  }
  const orgs = await readJson<Organization[]>(orgsRes);
  const placements = await readJson<OpsPlacement[]>(placementsRes);
  const needsApproval = me.features?.rateCards === true;
  const names = new Map(orgs.map((org) => [org.id, org.name]));
  const rates = await Promise.all(
    placements.map(async (placement) => {
      const response = await springFetch(`/api/v1/placements/${placement.id}/rates`);
      return response.ok ? await readJson<PlacementRate[]>(response) : null;
    }),
  );
  return (
    <DashboardPage title="Rates" wide>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Each rate applies from its date. Hours use the rate in force on the day their work started, frozen when they
        are approved. Rates are never edited: a change is a new rate.
        {needsApproval ? " Another finance person approves each change before it applies." : ""}
      </p>
      {needsApproval ? (
        <Link
          href="/dashboard/finance/approvals"
          className="inline-flex min-h-11 items-center justify-self-start text-sm font-medium underline decoration-brand underline-offset-4"
        >
          Rates waiting for approval
        </Link>
      ) : null}
      {placements.length === 0 ? (
        <EmptyState title="No placements" body="Rates appear once coaches are placed at clubs." />
      ) : (
        <ul className="grid gap-3">
          {placements.map((placement, index) => (
            <li key={placement.id} className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">
                  {placement.organizationName ?? names.get(placement.organizationId) ?? "Club"}
                </span>
                <span className="text-ink-muted">
                  {personLabel(placement.coachDisplayName, placement.coachEmail, "Coach without a profile name")} ·{" "}
                  {placement.startsOn ?? "—"} → {placement.endsOn ?? "open"} · {statusLabel(placement.status)}
                </span>
              </div>
              {rates[index] === null ? <LoadError what="this placement's rates" /> : null}
              <ul className="divide-y divide-line rounded-xl border border-line">
                {(rates[index] ?? []).map((rate) => (
                  <li key={rate.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                    <span>
                      From {rate.effectiveFrom}
                      {rate.current ? <span className="ml-2 font-semibold">(in force today)</span> : null}
                      <span className="block text-xs text-ink-muted">{rate.reason}</span>
                    </span>
                    <span className="tabular-nums">
                      Coach {formatRate(rate.payMinorPerHour, rate.currency)} · Club{" "}
                      {formatRate(rate.billMinorPerHour, rate.currency)}
                    </span>
                  </li>
                ))}
              </ul>
              {placement.status === "ACTIVE" ? (
                <RateForm placementId={placement.id} startsOn={placement.startsOn} needsApproval={needsApproval} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
