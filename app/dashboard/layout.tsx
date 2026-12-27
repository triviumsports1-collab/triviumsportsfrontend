import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConfirmEmailNotice } from "@/components/saas/confirm-email-notice";
import { DashboardNav } from "@/components/saas/dashboard-nav";
import { OpsWorkspace } from "@/components/saas/ops-workspace";
import { SessionKeeper } from "@/components/saas/session-keeper";
import { requireMe } from "@/lib/api/server";
import { canEnter, mainMenu } from "@/lib/auth/access";
import { accessSecondsLeft } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  const keeper = <SessionKeeper expiresInSeconds={await accessSecondsLeft()} />;
  const notice = me.emailVerified || me.mfaPending ? null : <ConfirmEmailNotice email={me.email} />;
  if (canEnter(me, "ops")) {
    return (
      <div className="min-h-full bg-canvas">
        {keeper}
        {notice}
        <OpsWorkspace email={me.email} menu={mainMenu(me)}>
          {children}
        </OpsWorkspace>
      </div>
    );
  }
  return (
    <div className="min-h-full bg-canvas">
      {keeper}
      {notice}
      <DashboardNav email={me.email} menu={mainMenu(me)} />
      {children}
    </div>
  );
}
