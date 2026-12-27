"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImpactTable, cardTarget } from "@/components/saas/rate-card-manager";
import type { RateCard, RateCardVersion, RateRequest } from "@/lib/api/types";
import { statusLabel } from "@/lib/saas/labels";
import { formatRate } from "@/lib/saas/money";
import { decideRateRequestAction, decideRateVersionAction, type RateResult } from "@/lib/saas/rate-card-actions";

const field = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink";
const button = "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold disabled:opacity-60";

/** Pending rate card changes and requests for other rates, each with Approve and Reject (a note is needed). */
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
    <div className="grid gap-6">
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
              return (
                <li key={version.id} className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {card ? `${card.name} · ${cardTarget(card)}` : "Rate card"} · version {version.versionNo}
                    </span>
                    <span className="tabular-nums">
                      From {version.effectiveFrom} · Club {formatRate(version.billMinorPerHour, "USD")} · Coach{" "}
                      {formatRate(version.payMinorPerHour, "USD")}
                    </span>
                  </div>
                  <p className="text-ink-muted">
                    {version.reason}
                    {version.proposedBy ? ` · proposed by ${version.proposedBy}` : ""}
                  </p>
                  <ImpactTable impact={version.impact} />
                  <Decide
                    mayDecide={version.mayDecide}
                    decide={(decision, note) => decideRateVersionAction(version.id, decision, note)}
                  />
                </li>
              );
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
    </div>
  );
}

function RequestItem({ request }: { request: RateRequest }) {
  return (
    <li className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">
          {request.coachName ?? "Coach"} at {request.clubName ?? "club"}
        </span>
        <span className="text-ink-muted">
          {request.placementId ? "Already placed, keeps the current rates until this is approved" : "Waiting to be placed"} · from{" "}
          {request.startsOn ?? "—"} · {statusLabel(request.state)}
        </span>
      </div>
      <dl className="grid gap-1 sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">Club rate asked for</dt>
          <dd className="tabular-nums">
            {formatRate(request.requestedBillMinorPerHour, "USD")} (card:{" "}
            {formatRate(request.cardBillMinorPerHour, "USD")})
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Coach rate asked for</dt>
          <dd className="tabular-nums">
            {formatRate(request.requestedPayMinorPerHour, "USD")} (card:{" "}
            {formatRate(request.cardPayMinorPerHour, "USD")})
          </dd>
        </div>
      </dl>
      <p className="text-ink-muted">
        {request.rateReason}
        {request.requestedBy ? ` · asked by ${request.requestedBy}` : ""}
      </p>
      <Decide mayDecide={request.mayDecide} decide={(decision, note) => decideRateRequestAction(request.id, decision, note)} />
    </li>
  );
}

function Decide({
  mayDecide,
  decide,
}: {
  mayDecide: boolean;
  decide: (decision: "approve" | "reject", note?: string) => Promise<RateResult<unknown>>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  if (!mayDecide) {
    return <p className="text-ink-muted">You proposed or asked for this, so another Finance person decides it.</p>;
  }
  async function run(decision: "approve" | "reject") {
    if (decision === "reject" && note.trim().length < 3) {
      setError("Add a note saying why it is rejected.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await decide(decision, note.trim() || undefined);
    setPending(false);
    if (!result.ok) {
      setError(result.detail);
      return;
    }
    router.refresh();
  }
  return (
    <div className="grid gap-2">
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-ink">
        Note (needed to reject)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={512} className={field} />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={pending} onClick={() => void run("reject")} className={`${button} border border-line`}>
          Reject
        </button>
        <button type="button" disabled={pending} onClick={() => void run("approve")} className={`${button} bg-brand text-ink`}>
          {pending ? "Working…" : "Approve"}
        </button>
      </div>
    </div>
  );
}
