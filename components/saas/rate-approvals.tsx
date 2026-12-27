"use client";

import { ConfirmAction, ReasonAction, type Outcome } from "@/components/saas/decide";
import { cardTarget, ImpactTable } from "@/components/saas/rate-card-manager";
import type { RateCard, RateCardVersion, RateRequest } from "@/lib/api/types";
import { formatRate } from "@/lib/saas/money";
import { momentText } from "@/lib/saas/payment-text";
import { decideRateRequestAction, decideRateVersionAction } from "@/lib/saas/rate-card-actions";
import { formatDate } from "@/lib/saas/time-format";

/** Pending rate card changes and requests for other rates, each with Approve and Reject. */
export function RateApprovals({
  versions,
  requests,
  cards,
}: {
  versions: RateCardVersion[];
  requests: RateRequest[];
  cards: RateCard[];
}) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const open = requests.filter((request) => request.state === "AWAITING_RATE_APPROVAL");
  return (
    <>
      <section className="grid gap-3" aria-labelledby="card-changes">
        <h2 id="card-changes" className="text-lg font-semibold text-ink">
          Rate card changes
        </h2>
        {versions.length === 0 ? (
          <p className="text-sm text-ink-muted">No rate card change is waiting.</p>
        ) : (
          <ul className="grid gap-3">
            {versions.map((version) => {
              const card = byId.get(version.rateCardId);
              return <VersionItem key={version.id} version={version} name={card ? `${card.name} · ${cardTarget(card)}` : "Rate card"} />;
            })}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="other-rates">
        <h2 id="other-rates" className="text-lg font-semibold text-ink">
          Other rates asked for
        </h2>
        {open.length === 0 ? (
          <p className="text-sm text-ink-muted">No request for other rates is waiting.</p>
        ) : (
          <ul className="grid gap-3">
            {open.map((request) => (
              <RequestItem key={request.id} request={request} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function VersionItem({ version, name }: { version: RateCardVersion; name: string }) {
  const from = formatDate(version.effectiveFrom);
  const rates = `Club ${formatRate(version.billMinorPerHour, "USD")} · Coach ${formatRate(version.payMinorPerHour, "USD")}`;
  const moved = version.impact.length;
  return (
    <li className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">
          {name} · version {version.versionNo}
        </span>
        <span className="tabular-nums">
          From {from} · {rates}
        </span>
      </div>
      <p className="break-words text-ink-muted">
        {version.reason} · proposed {momentText(version.proposedAt)}
        {version.proposedBy ? ` by ${version.proposedBy}` : ""}
      </p>
      <ImpactTable impact={version.impact} />
      <Decide
        mayDecide={version.mayDecide}
        about={`${name}, version ${version.versionNo}`}
        effect={
          <>
            <p>
              <strong className="text-ink">{rates}</strong>, from {from}.
            </p>
            <p>
              {moved === 0
                ? "No placement moves with it. New placements get these rates."
                : `${moved === 1 ? "1 placement moves" : `${moved} placements move`} to the new rates, and new placements get them too.`}{" "}
              Approved hours keep their rate.
            </p>
          </>
        }
        decide={(decision, note) => decideRateVersionAction(version.id, decision, note)}
      />
    </li>
  );
}

function RequestItem({ request }: { request: RateRequest }) {
  const about = `${request.coachName ?? "Coach"} at ${request.clubName ?? "club"}`;
  const from = request.startsOn ? formatDate(request.startsOn) : null;
  const bill = formatRate(request.requestedBillMinorPerHour, "USD");
  const pay = formatRate(request.requestedPayMinorPerHour, "USD");
  return (
    <li className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">{about}</span>
        <span className="text-ink-muted">
          {request.placementId ? "Already placed, keeps the current rates until this is approved" : "Waiting to be placed"}
          {from ? ` · from ${from}` : ""}
        </span>
      </div>
      <dl className="grid gap-1 sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">Club rate asked for</dt>
          <dd className="tabular-nums">
            {bill} (card: {formatRate(request.cardBillMinorPerHour, "USD")})
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Coach rate asked for</dt>
          <dd className="tabular-nums">
            {pay} (card: {formatRate(request.cardPayMinorPerHour, "USD")})
          </dd>
        </div>
      </dl>
      <p className="break-words text-ink-muted">
        {request.rateReason ? `${request.rateReason} · ` : ""}asked {momentText(request.requestedAt)}
        {request.requestedBy ? ` by ${request.requestedBy}` : ""}
      </p>
      <Decide
        mayDecide={request.mayDecide}
        about={about}
        effect={
          <>
            <p>
              <strong className="text-ink">
                Club {bill} · Coach {pay}
              </strong>
              {from ? `, from ${from}` : ""}.
            </p>
            <p>
              {request.placementId
                ? "These rates apply to this placement from that date. Approved hours keep their rate."
                : "The coach is placed at the club with these rates."}
            </p>
          </>
        }
        decide={(decision, note) => decideRateRequestAction(request.id, decision, note)}
      />
    </li>
  );
}

function Decide({
  mayDecide,
  about,
  effect,
  decide,
}: {
  mayDecide: boolean;
  about: string;
  effect: React.ReactNode;
  decide: (decision: "approve" | "reject", note?: string) => Promise<Outcome>;
}) {
  if (!mayDecide) {
    return <p className="text-ink-muted">You proposed or asked for this, so another finance person decides it.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        label="Approve"
        about={about}
        title="Approve these rates?"
        confirm="Approve rates"
        done="Rates approved."
        run={() => decide("approve")}
      >
        {effect}
      </ConfirmAction>
      <ReasonAction
        label="Reject"
        about={about}
        title="Reject these rates?"
        question="Why is it rejected?"
        least={3}
        most={512}
        done="Rates rejected."
        run={(note) => decide("reject", note)}
      >
        The rates in force stay as they are.
      </ReasonAction>
    </div>
  );
}
