import Link from "next/link";
import { PayoutCalculateForm } from "@/components/saas/payout-calculate-form";
import { StatusBadge } from "@/components/saas/status-badge";
import type { BillingGap, Reconciliation, ReconciliationCurrency } from "@/lib/api/types";
import { formatMinor, formatSignedMinor } from "@/lib/saas/money";
import { coachLabel } from "@/lib/saas/payout-text";
import { formatDate, formatDuration } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

/** Where a period's money stands, per currency. Every figure comes from the API; nothing is added up here. */
export function ReconciliationPanel({ data }: { data: Reconciliation }) {
  return (
    <section aria-label="Reconciliation" className="grid gap-4">
      {data.currencies.map((row) => (
        <CurrencyCard key={row.currency} data={data} row={row} />
      ))}
    </section>
  );
}

function CurrencyCard({ data, row }: { data: Reconciliation; row: ReconciliationCurrency }) {
  const money = (amount: number) => formatMinor(amount, row.currency);
  const pay: [string, number][] = [
    ["Paid", row.paidMinor],
    ["Approved, not paid yet", row.approvedUnpaidMinor],
    ["Waiting for approval", row.awaitingApprovalMinor],
    ["Not in a batch yet", row.toCalculateMinor],
    ["Held (coach balance below zero)", row.heldMinor],
    ["Already handled by remittance runs", row.previousProcessMinor],
    ["Remittance and ledger disagree", row.needsReviewMinor],
  ];
  return (
    <div className="grid gap-4 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Reconciliation · {row.currency}</h2>
        <StatusBadge label={row.balanced ? "Everything adds up" : "Needs a look"} tone={row.balanced ? "good" : "problem"} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <dl className="grid content-start gap-1">
          <Row label="Earned in this period" value={money(row.earnedMinor)} strong />
          {pay
            .filter(([, amount]) => amount !== 0)
            .map(([label, amount]) => (
              <Row key={label} label={label} value={money(amount)} />
            ))}
          {row.differenceMinor !== 0 ? <Row label="Unexplained difference" value={money(row.differenceMinor)} strong /> : null}
        </dl>
        <dl className="grid content-start gap-1">
          <Row label="Approved hours" value={`${formatDuration(row.approvedMinutes)} · ${row.approvedEntries} entries`} />
          <Row label="Entries that differ from the ledger" value={String(row.mismatchedEntries)} />
          <Row label="Club billing for these hours" value={money(row.billExpectedMinor)} />
          <Row label="Invoiced so far" value={money(row.billedMinor)} />
          <Row label="Entries not invoiced yet" value={String(row.notInvoicedEntries)} />
        </dl>
      </div>
      {row.needsReviewMinor !== 0 ? (
        <p role="note">
          For some entries the older remittance run and the ledger show different amounts. They are kept out of payouts
          until finance has checked them.
        </p>
      ) : null}
      {row.billingGaps?.length ? <BillingGaps gaps={row.billingGaps} currency={row.currency} /> : null}
      {row.held.length > 0 ? (
        <div>
          <p className="font-medium">Held for finance to decide</p>
          <ul className="mt-1 grid gap-1 text-ink-muted">
            {row.held.map((held) => (
              <li key={held.coachUserId}>
                {coachLabel(held)}: {formatSignedMinor(held.amountMinor, held.currency)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {row.openBatchId ? (
        <Link
          href={`/dashboard/finance/payouts/${row.openBatchId}`}
          className={`inline-flex min-h-11 items-center justify-self-start ${textLink}`}
        >
          Open the batch waiting for approval
        </Link>
      ) : row.toCalculateCoaches > 0 && data.periodStatus === "LOCKED" ? (
        <PayoutCalculateForm periodId={data.payPeriodId} row={row} />
      ) : row.toCalculateCoaches > 0 ? (
        <p className="text-ink-muted">Payouts can be calculated once this period is locked.</p>
      ) : null}
    </div>
  );
}

/** A correction changes the coach's pay only. A person decides what to do about the club's bill. */
function BillingGaps({ gaps, currency }: { gaps: BillingGap[]; currency: string }) {
  return (
    <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
      <p className="font-medium">! Corrections the club&apos;s bill does not include</p>
      <p className="mt-1">
        These minutes were corrected after approval. The coach&apos;s pay changed, but the club is billed for the approved
        minutes. Nothing is billed or credited automatically, and this note stays after you settle it with the club.
      </p>
      <ul className="mt-2 grid gap-2">
        {gaps.map((gap) => (
          <li key={gap.timesheetId}>
            <span className="font-medium">
              {gap.coachName ?? "Coach"} · {gap.clubName ?? "Club"} · {formatDate(gap.workDate)}
            </span>
            <span className="block">
              Paid for {formatDuration(gap.paidMinutes)}, {gap.invoiced ? "club invoiced for" : "club will be invoiced for"}{" "}
              {formatDuration(gap.billedMinutes)}:{" "}
              <strong className="tabular-nums">
                {formatMinor(Math.abs(gap.amountMinor), currency)} {gap.amountMinor < 0 ? "billed too much" : "not billed"}
              </strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className={strong ? "font-semibold" : "text-ink-muted"}>{label}</dt>
      <dd className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>{value}</dd>
    </div>
  );
}
