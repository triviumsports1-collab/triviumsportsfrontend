import Link from "next/link";
import { PayOnlineButton } from "@/components/saas/payments/pay-online-button";
import { StatusBadge } from "@/components/saas/status-badge";
import type { Invoice } from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { clubInvoiceState, dayText, invoiceName } from "@/lib/saas/payment-text";
import { INVOICE_TONE } from "@/lib/saas/status";
import { textLink } from "@/lib/ui-classes";

type Props = {
  invoice: Invoice;
  /** Clubs can pay on the payment page. */
  online: boolean;
  /** The person has just come back from the payment page and the answer is not in yet. */
  confirming: boolean;
  /** Opens the whole invoice; left out on that page itself. */
  href?: string;
};

/** What a club has to know about one invoice: how much, by when, and what happens next. */
export function ClubInvoice({ invoice, online, confirming, href }: Props) {
  const state = clubInvoiceState(invoice);
  const name = invoiceName(invoice);
  const credited = invoice.creditedCents ?? 0;
  const owed = formatMinor(invoice.balanceCents, invoice.currency);
  return (
    <div className="grid gap-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          {href ? (
            <h2 className="text-base font-semibold">
              <Link href={href} className={`inline-flex min-h-11 items-center ${textLink} font-semibold`}>
                {name}
              </Link>
            </h2>
          ) : null}
          {invoice.invoiceNumber ? (
            <p className="text-ink-muted">
              Hours from {dayText(invoice.periodStart)} to {dayText(invoice.periodEnd)}
            </p>
          ) : null}
          {state.payable && invoice.dueOn ? <p>Due {dayText(invoice.dueOn)}</p> : null}
        </div>
        <div className="grid justify-items-start gap-1 sm:justify-items-end">
          <span className="text-lg font-semibold tabular-nums">
            {state.payable ? owed : formatMinor(invoice.totalCents, invoice.currency)}
          </span>
          <StatusBadge label={state.label} tone={INVOICE_TONE[state.tone]} />
        </div>
      </div>
      {state.note ? <p className="text-ink-muted">{state.note}</p> : null}
      {credited > 0 ? (
        <dl className="grid gap-1 text-ink-muted">
          <Amount label="Invoice total" value={formatMinor(invoice.totalCents, invoice.currency)} />
          {invoice.credits?.map((credit) => (
            <Amount key={credit.id} label={`Credit: ${credit.reason}`} value={`−${formatMinor(credit.amountCents, invoice.currency)}`} />
          ))}
          {state.payable ? <Amount label="Left to pay" value={owed} /> : null}
        </dl>
      ) : null}
      {!online && invoice.deliveryStatus && ["PENDING", "SENDING", "FAILED"].includes(invoice.deliveryStatus) ? (
        <p className="text-ink-muted">Saved. The payment link follows shortly; nothing to do on your side.</p>
      ) : null}
      {online && state.payable && !confirming ? (
        <>
          <PayOnlineButton invoiceId={invoice.id} label={`Pay ${owed} online`} about={name} />
          {invoice.invoiceNumber ? (
            <p className="text-xs text-ink-muted">
              Paying by bank transfer or check instead? Write {invoice.invoiceNumber} on it and it is marked as paid once it
              arrives.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
