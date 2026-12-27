import { DashboardPage } from "@/components/saas/dashboard-page";
import { LoadError } from "@/components/saas/load-error";
import { VisaForm } from "@/components/saas/visa-form";
import { VisaTimeline } from "@/components/saas/visa-timeline";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { VisaSnapshot } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/coach/compliance");

export default async function CoachCompliancePage() {
  await requirePage("/dashboard/coach/compliance");
  const response = await springFetch("/api/v1/me/visa-snapshot");
  const loadFailed = failedStatus(response);
  const snapshot = response.ok ? await readJson<VisaSnapshot>(response) : null;
  return (
    <DashboardPage
      title="Work authorization"
      description="Keep these dates current. We email you 90, 60, 30 and 7 days before one runs out."
    >
      {loadFailed ? (
        // No form here: saving an empty one would replace what is stored.
        <LoadError what="your work authorization" status={loadFailed} />
      ) : (
        <>
          <VisaTimeline snapshot={snapshot} />
          <VisaForm snapshot={snapshot} />
        </>
      )}
    </DashboardPage>
  );
}
