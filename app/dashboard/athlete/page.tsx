import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/athlete");

export default async function AthleteHomePage() {
  await requirePage("/dashboard/athlete");
  return (
    <DashboardPage title="Player workspace">
      <EmptyState
        title="Profile in progress"
        body="Player tools stay on this workspace. Coaching hours and club invoices live on coach and club dashboards."
      />
    </DashboardPage>
  );
}
