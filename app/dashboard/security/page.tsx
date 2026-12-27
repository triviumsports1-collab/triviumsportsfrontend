import { redirect } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { ResetTwoStepForm } from "@/components/saas/reset-two-step-form";
import { TwoStepPanel } from "@/components/saas/two-step-panel";
import { readJson, requireMe, springFetch } from "@/lib/api/server";
import type { MfaStatus } from "@/lib/api/types";
import { can } from "@/lib/auth/access";
import { homeForRole } from "@/lib/auth/roles";

export const metadata = { title: "Security" };

/** Uses requireMe, not requirePage: accounts held back until they set this up must reach it. */
export default async function SecurityPage() {
  const me = await requireMe();
  const status = await readJson<MfaStatus>(await springFetch("/api/v1/me/mfa"));
  if (!status.available) {
    redirect(homeForRole(me.role));
  }
  return (
    <DashboardPage title="Security">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Two-step sign-in</h2>
        <p className="max-w-prose text-sm text-ink-muted">
          Signing in asks for your password and a code from your phone, so a stolen password is not enough.
        </p>
        {me.mfaPending && !status.enabled ? (
          <p className="max-w-md rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink">
            Your role needs two-step sign-in. Set it up to open the rest of the workspace.
          </p>
        ) : null}
        <TwoStepPanel status={status} homeHref={homeForRole(me.role)} />
      </section>
      {can(me, "staff.manage") && status.enabled ? (
        <section className="space-y-4 border-t border-line pt-6">
          <h2 className="text-lg font-semibold text-ink">Help a colleague who lost their phone</h2>
          <ResetTwoStepForm />
        </section>
      ) : null}
    </DashboardPage>
  );
}
