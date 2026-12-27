import type { ReactNode } from "react";
import { SectionTabs } from "@/components/saas/section-tabs";
import { requireArea } from "@/lib/api/server";
import { menuFor } from "@/lib/auth/access";

export default async function FinanceLayout({ children }: { children: ReactNode }) {
  const me = await requireArea("finance");
  return (
    <>
      <SectionTabs label="Finance" menu={menuFor(me, "finance")} />
      {children}
    </>
  );
}
