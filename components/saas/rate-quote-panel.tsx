"use client";

import { useEffect, useState } from "react";
import type { RateQuote, RateScope } from "@/lib/api/types";
import { formatRate } from "@/lib/saas/money";
import { rateQuoteAction } from "@/lib/saas/rate-card-actions";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink";
const labelClass = "block text-sm font-medium text-ink";

const FROM: Record<RateScope, string> = {
  COACH_AT_ORGANIZATION: "this coach at this club",
  ORGANIZATION: "this club's card",
  COACH: "this coach's card",
  PLATFORM: "the standard card",
};

/** The card rates for a coach at a club on a start date. `quote` is null while loading or when it could not be read. */
export function useRateQuote(coachUserId: string | null, organizationId: string, startsOn: string) {
  const key = coachUserId && organizationId ? `${coachUserId}|${organizationId}|${startsOn}` : null;
  const [answer, setAnswer] = useState<{ key: string; quote: RateQuote | null } | null>(null);
  useEffect(() => {
    if (!key || !coachUserId) return;
    let current = true;
    void rateQuoteAction(organizationId, coachUserId, startsOn || undefined).then((found) => {
      if (current) setAnswer({ key, quote: found });
    });
    return () => {
      current = false;
    };
  }, [key, coachUserId, organizationId, startsOn]);
  const fresh = key !== null && answer?.key === key;
  return { quote: fresh ? answer.quote : null, loading: key !== null && !fresh };
}

function RateInput({ name, label, required }: { name: string; label: string; required: boolean }) {
  return (
    <label className={labelClass}>
      {label}
      <input name={name} type="number" min={0} step="0.01" required={required} className={field} />
    </label>
  );
}

/**
 * Rates for the place dialog. With rate cards off: the club and coach rates, typed as before. With them on: what
 * the cards give (Ops see the club rate and only that a coach rate is set), and optional fields to ask Finance for
 * other rates, with a reason.
 */
export function RateQuotePanel({ quote, loading }: { quote: RateQuote | null; loading: boolean }) {
  if (loading) {
    return <p className="text-sm text-ink-muted">Reading the rate cards…</p>;
  }
  if (quote && !quote.enabled) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <RateInput name="billUsd" label="Club bill rate (USD / hour)" required />
        <RateInput name="payUsd" label="Coach pay rate (USD / hour)" required />
      </div>
    );
  }
  const missing = !quote || quote.billMinorPerHour === null || !quote.paySet;
  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-canvas p-3 text-sm">
      {quote ? (
        <ul className="grid gap-1">
          <li className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">Club rate</span>
            {quote.billMinorPerHour !== null ? (
              <span className="tabular-nums">
                {formatRate(quote.billMinorPerHour, "USD")}
                {quote.billFrom ? <span className="text-ink-muted"> · from {FROM[quote.billFrom]}</span> : null}
              </span>
            ) : (
              <span className="text-amber-800">No rate card sets it</span>
            )}
          </li>
          <li className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">Coach rate</span>
            {quote.paySet ? (
              <span>
                {quote.payMinorPerHour !== null ? (
                  <span className="tabular-nums">{formatRate(quote.payMinorPerHour, "USD")} · </span>
                ) : null}
                From the rate card <span aria-hidden="true">✓</span>
              </span>
            ) : (
              <span className="text-amber-800">No rate card sets it</span>
            )}
          </li>
        </ul>
      ) : (
        <p className="text-amber-800">The rate cards could not be read. You can still ask Finance for rates below.</p>
      )}
      {missing ? (
        <p className="text-ink-muted">
          Enter the missing rate below. The placement is made once Finance approve it; the coach and club are told
          then.
        </p>
      ) : null}
      <details open={missing} className="rounded-xl border border-line bg-white p-3">
        <summary className="min-h-11 cursor-pointer content-center font-medium">Ask for other rates</summary>
        <p className="mt-1 text-ink-muted">
          Leave a rate empty to use the card. A rate typed here goes to Finance; until they approve it the card rate
          applies.
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <RateInput name="billUsd" label="Club rate (USD / hour)" required={quote?.billMinorPerHour === null} />
          <RateInput name="payUsd" label="Coach rate (USD / hour)" required={quote ? !quote.paySet : false} />
          <label className={`${labelClass} sm:col-span-2`}>
            Reason for Finance
            <input name="rateReason" maxLength={512} className={field} />
          </label>
        </div>
      </details>
    </div>
  );
}
