import { DashboardPage } from "@/components/saas/dashboard-page";
import { VisaForm } from "@/components/saas/visa-form";
import { VisaTimeline } from "@/components/saas/visa-timeline";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { VisaSnapshot } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/coach/compliance");

export default async function CoachCompliancePage() {
  await requirePage("/dashboard/coach/compliance");
  const response = await springFetch("/api/v1/me/visa-snapshot");
  let loadFailed: number | null = null;
  const snapshot = response.ok ? await readJson<VisaSnapshot>(response) : null;
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Work authorization">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <VisaTimeline snapshot={snapshot} />
      <VisaForm snapshot={snapshot} />
    </DashboardPage>
  );
}
