import type { ReactNode } from "react";
import { FinanceSubnav } from "@/components/saas/finance-subnav";
import { requireRoles } from "@/lib/api/server";
import { FINANCE_ROLES } from "@/lib/auth/roles";

export default async function FinanceLayout({ children }: { children: ReactNode }) {
  const me = await requireRoles(FINANCE_ROLES);
  return (
    <>
      <FinanceSubnav
        ledger={me.features?.payLedger === true}
        payouts={me.features?.payPayouts === true}
        rateCards={me.features?.rateCards === true}
        payments={me.features?.paymentsOnline === true || me.features?.paymentsManual === true}
      />
      {children}
    </>
  );
}
