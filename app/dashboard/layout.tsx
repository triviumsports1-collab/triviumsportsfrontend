import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/saas/app-shell";
import { ConfirmEmailNotice } from "@/components/saas/confirm-email-notice";
import { SessionKeeper } from "@/components/saas/session-keeper";
import { requireMe } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { detailPages, mainMenu, managesOwnSecurity } from "@/lib/auth/access";
import { SIDEBAR_COOKIE } from "@/lib/auth/cookies";
import { accountLabel } from "@/lib/auth/roles";
import { accessSecondsLeft } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Dashboard | Trivium Sports", template: "%s | Trivium Sports" },
  robots: { index: false, follow: false },
};

/** A person of one club sees its name; everyone else sees what kind of account this is. */
function whoLabel(me: Me): string {
  return me.memberships?.length === 1 ? me.memberships[0].organizationName : accountLabel(me.role);
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  return (
    <>
      <SessionKeeper expiresInSeconds={await accessSecondsLeft()} />
      <AppShell
        email={me.email}
        who={whoLabel(me)}
        // Held back until two-step sign-in is set up: every other page would only send them back here.
        menu={me.mfaPending ? [] : mainMenu(me)}
        details={me.mfaPending ? [] : detailPages(me)}
        security={managesOwnSecurity(me)}
        sidebarClosed={(await cookies()).get(SIDEBAR_COOKIE)?.value === "closed"}
        notice={me.emailVerified || me.mfaPending ? null : <ConfirmEmailNotice email={me.email} />}
      >
        {children}
      </AppShell>
    </>
  );
}
