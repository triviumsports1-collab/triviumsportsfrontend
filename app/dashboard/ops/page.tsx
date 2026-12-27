import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { StatCard } from "@/components/saas/stat-card";
import { TalentPoolBanner } from "@/components/saas/talent-pool-banner";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { OpsSummary } from "@/lib/api/types";
import { canOpen, pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops");

export const dynamic = "force-dynamic";

export default async function OpsHomePage() {
  const me = await requirePage("/dashboard/ops");
  const summary = await readJson<OpsSummary>(await springFetch("/api/v1/ops/summary"));
  return (
    <DashboardPage title="Dashboard">
      <TalentPoolBanner me={me} />
      <p className="text-sm text-ink-muted">
        Post roles for clubs, assign coaches, and watch work-authorization dates. This workspace is not the public site.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active jobs" value={summary.activeJobs} href="/dashboard/ops/jobs" />
        <StatCard label="Placements" value={summary.totalPlacements} href="/dashboard/ops/hiring" />
        <StatCard
          label="Hours waiting for approval"
          value={summary.pendingTimesheets}
          href={canOpen(me, "/dashboard/ops/time") ? "/dashboard/ops/time" : undefined}
        />
        <StatCard label="New leads" value={summary.newLeads ?? 0} href="/dashboard/ops/leads" />
        <StatCard label="Compliance alerts" value={summary.complianceAlerts} href="/dashboard/ops/compliance" />
      </div>
      <p className="text-xs text-ink-muted">{summary.disclaimer}</p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard/ops/jobs/new"
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
        >
          Create job
        </Link>
        <Link
          href="/dashboard/ops/hiring"
          className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium text-ink"
        >
          Assign coach
        </Link>
      </div>
    </DashboardPage>
  );
}
