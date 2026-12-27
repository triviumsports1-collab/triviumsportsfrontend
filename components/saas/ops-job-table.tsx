import Link from "next/link";
import { DataTable } from "@/components/saas/data-table";
import { JobPublishToggle } from "@/components/saas/job-publish-toggle";
import { StatusBadge } from "@/components/saas/status-badge";
import type { JobPosting, Organization } from "@/lib/api/types";
import { statusBadge } from "@/lib/saas/status";
import { textLink } from "@/lib/ui-classes";

function location(job: JobPosting) {
  const parts = [job.city, job.state].filter(Boolean);
  if (job.remoteFlag) {
    parts.push("Remote");
  }
  return parts.length > 0 ? parts.join(", ") : "Not set";
}

export function OpsJobTable({
  jobs,
  organizations,
}: {
  jobs: JobPosting[];
  organizations: Organization[];
}) {
  const names = new Map(organizations.map((org) => [org.id, org.name]));
  return (
    <DataTable label="Jobs" columns={[{ label: "Job" }, { label: "Club" }, { label: "Location" }, { label: "Status" }, { label: "Actions", hidden: true }]}>
          {jobs.map((job) => (
            <tr key={job.id} className="border-b border-line last:border-0">
              <td className="px-4 py-3 font-medium text-ink">{job.title}</td>
              <td className="px-4 py-3 text-ink-muted">{names.get(job.organizationId) ?? "Club"}</td>
              <td className="px-4 py-3 text-ink-muted">{location(job)}</td>
              <td className="px-4 py-3 tabular-nums"><StatusBadge {...statusBadge(job.status)} /></td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3 whitespace-nowrap">
                  <JobPublishToggle jobId={job.id} title={job.title} published={job.status === "PUBLISHED"} />
                  {job.status === "PUBLISHED" ? (
                    <Link href={`/jobs/${job.slug}`} aria-label={`Public page: ${job.title}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                      Public page
                    </Link>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
  );
}
