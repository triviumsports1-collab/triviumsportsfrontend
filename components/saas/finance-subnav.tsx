"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const BASE = [
  { href: "/dashboard/finance", label: "Remittance" },
  { href: "/dashboard/finance/invoices", label: "Invoices" },
] as const;
const LEDGER = [
  { href: "/dashboard/finance/periods", label: "Pay periods" },
  { href: "/dashboard/finance/adjustments", label: "Adjustments" },
  { href: "/dashboard/finance/rates", label: "Rates" },
] as const;
const RATE_CARDS = [
  { href: "/dashboard/finance/rate-cards", label: "Rate cards" },
  { href: "/dashboard/finance/approvals", label: "Approvals" },
] as const;
const PAYMENTS = [{ href: "/dashboard/finance/payment-problems", label: "Payment problems" }] as const;
const PAYOUTS = [{ href: "/dashboard/finance/payouts", label: "Payouts" }] as const;

/** Finance tabs. Ledger, rate card and payout tabs appear only when those features are switched on. */
export function FinanceSubnav({
  ledger,
  payouts,
  rateCards = false,
  payments = false,
}: {
  ledger: boolean;
  payouts: boolean;
  rateCards?: boolean;
  payments?: boolean;
}) {
  const pathname = usePathname();
  const tabs = [
    ...BASE,
    ...(payments ? PAYMENTS : []),
    ...(ledger ? LEDGER : []),
    ...(rateCards ? RATE_CARDS : []),
    ...(payouts ? PAYOUTS : []),
  ];
  return (
    <nav className="border-b border-line bg-white" aria-label="Finance">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-2">
        {tabs.map((tab) => {
          const active =
            tab.href === "/dashboard/finance"
              ? pathname === "/dashboard/finance"
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={
                active
                  ? "inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
                  : "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink"
              }
              aria-current={active ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
