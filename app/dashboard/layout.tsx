import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConfirmEmailNotice } from "@/components/saas/confirm-email-notice";
import { DashboardNav } from "@/components/saas/dashboard-nav";
import { OpsWorkspace } from "@/components/saas/ops-workspace";
import { SessionKeeper } from "@/components/saas/session-keeper";
import { requireMe } from "@/lib/api/server";
import { OPS_ROLES, PLACEMENT_ROLES } from "@/lib/auth/roles";
import { accessSecondsLeft } from "@/lib/auth/session";
import { clubAccess } from "@/lib/auth/memberships";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  const keeper = <SessionKeeper expiresInSeconds={await accessSecondsLeft()} />;
  const notice = me.emailVerified || me.mfaPending ? null : <ConfirmEmailNotice email={me.email} />;
  if (OPS_ROLES.includes(me.role)) {
    return (
      <div className="min-h-full bg-canvas">
        {keeper}
        {notice}
        <OpsWorkspace
          email={me.email}
          role={me.role}
          invitations={me.features?.invitations === true}
          blog={me.features?.blogWrite === true || me.features?.blogModerate === true}
          talentPool={me.features?.placementWorkflow === true && PLACEMENT_ROLES.includes(me.role)}
        >
          {children}
        </OpsWorkspace>
      </div>
    );
  }
  return (
    <div className="min-h-full bg-canvas">
      {keeper}
      {notice}
      <DashboardNav
        role={me.role}
        email={me.email}
        invitations={me.features?.invitations === true}
        blog={me.features?.blogWrite === true || me.features?.blogModerate === true}
        club={clubAccess(me.memberships ?? [])}
        placements={me.features?.placementWorkflow === true}
      />
      {children}
    </div>
  );
}
