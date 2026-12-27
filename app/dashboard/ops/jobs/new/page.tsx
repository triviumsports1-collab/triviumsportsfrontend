import Link from "next/link";
import { CreateJobForm } from "@/components/saas/create-job-form";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Organization } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { outlineButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/jobs/new");

export default async function NewOpsJobPage() {
  await requirePage("/dashboard/ops/jobs/new");
  const clubs = await loadJson<Organization[]>("/api/v1/organizations");
  return (
    <DashboardPage title="New job" description="A job belongs to one club. Save it for later, or publish it on the public job board.">
      {!clubs.ok ? (
        <LoadError what="the clubs" status={clubs.status} />
      ) : clubs.data.length === 0 ? (
        <EmptyState
          title="No clubs yet"
          body="Set up a club first; a job always belongs to one."
          action={
            <Link href="/dashboard/ops/directory" className={outlineButton}>
              Open coaches and clubs
            </Link>
          }
        />
      ) : (
        <CreateJobForm organizations={clubs.data} />
      )}
    </DashboardPage>
  );
}
