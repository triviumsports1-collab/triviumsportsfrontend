import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";

/** A club page without a club: it could not be loaded, or there is none yet. */
export function NoClub({ title, failed }: { title: string; failed: number | null }) {
  return (
    <DashboardPage title={title}>
      {failed ? (
        <LoadError what="your club" status={failed} />
      ) : (
        <EmptyState title="No club yet" body="Trivium Sports sets up your club. Contact us if you expected to see it here." />
      )}
    </DashboardPage>
  );
}
