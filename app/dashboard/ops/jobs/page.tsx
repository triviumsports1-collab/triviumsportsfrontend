import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { OpsJobTable } from "@/components/saas/ops-job-table";
import { Pager } from "@/components/saas/pager";
import { loadJson, requirePage } from "@/lib/api/server";
import type { JobPosting, Organization, PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { primaryButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/jobs");

const PATH = "/dashboard/ops/jobs";

export default async function OpsJobsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePage("/dashboard/ops/jobs");
  const page = apiPage((await searchParams).page);
  const [clubs, jobs] = await Promise.all([
    loadJson<Organization[]>("/api/v1/organizations"),
    loadJson<PageResponse<JobPosting>>(`/api/v1/ops/jobs?page=${page}&size=25`),
  ]);
  const slice = jobs.ok ? serverSlice(jobs.data) : null;
  const newJob = (
    <Link href={`${PATH}/new`} className={primaryButton}>
      New job
    </Link>
  );
  return (
    <DashboardPage
      title="Jobs"
      description="Jobs of every club, the last changed first. Published jobs are on the public job board."
      actions={newJob}
    >
      {!clubs.ok ? <LoadError what="the club names" status={clubs.status} /> : null}
      {!jobs.ok ? <LoadError what="the jobs" status={jobs.status} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState title="No jobs yet" body="Create a job for a club, and publish it when people may apply." action={newJob} />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <OpsJobTable jobs={slice.items} organizations={clubs.ok ? clubs.data : []} />
          <Pager slice={slice} label="Pages of jobs" href={(next) => withQuery(PATH, { page: next > 1 ? next : undefined })} />
        </>
      ) : null}
    </DashboardPage>
  );
}
