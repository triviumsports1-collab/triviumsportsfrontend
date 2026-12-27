import { AttentionList, type AttentionItem } from "@/components/saas/attention-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { PageLink } from "@/components/saas/page-link";
import { SectionHeading } from "@/components/saas/section-heading";
import { StatCard } from "@/components/saas/stat-card";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage, type Loaded } from "@/lib/api/server";
import type {
  OpsSummary,
  PageResponse,
  PipelineSearch,
  PlacementRequest,
  ReadinessFlag,
  TalentPoolEntry,
  TimeException,
} from "@/lib/api/types";
import { canOpen, pageMetadata, type PageRoute } from "@/lib/auth/access";
import { formatDay, stageLabel } from "@/lib/saas/ats-stages";
import { splitQueue } from "@/lib/saas/ops-hours";
import { outlineButton, primaryButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops");

export const dynamic = "force-dynamic";

const HOURS = "/dashboard/ops/time";
const REVIEW = "/dashboard/ops/placements/review";
const POOL = "/dashboard/ops/talent-pool";
const HIRING = "/dashboard/ops/hiring";
const LATEST = 5;

export default async function OpsHomePage() {
  const me = await requirePage("/dashboard/ops");
  const load = <T,>(page: PageRoute, path: string): Promise<Loaded<T>> | null => (canOpen(me, page) ? loadJson<T>(path) : null);
  const [summary, hours, requests, flags, pool, applicants] = await Promise.all([
    loadJson<OpsSummary>("/api/v1/ops/summary"),
    load<TimeException[]>(HOURS, "/api/v1/ops/time/exceptions"),
    load<PlacementRequest[]>(REVIEW, "/api/v1/placements/requests"),
    load<ReadinessFlag[]>(REVIEW, "/api/v1/placements/readiness-flags"),
    load<PageResponse<TalentPoolEntry>>(POOL, "/api/v1/placements/talent-pool?size=1"),
    loadJson<PipelineSearch>(`/api/v1/applications/search?size=${LATEST}`),
  ]);
  const parts: (Loaded<unknown> | null)[] = [summary, hours, requests, flags, pool, applicants];
  const broken = parts.find((part) => part?.ok === false);
  const failed = broken && !broken.ok ? broken.status : null;
  const waiting = pool?.ok ? pool.data.totalElements : 0;
  const applied = applicants.ok ? (applicants.data.stageCounts.APPLIED ?? 0) : 0;

  const items: AttentionItem[] = [];
  const add = (count: number, one: string, many: string, rest: Omit<AttentionItem, "key" | "title">) => {
    if (count > 0) items.push({ key: rest.href, title: `${count} ${count === 1 ? one : many}`, ...rest });
  };
  const queue = splitQueue(hours?.ok ? hours.data : []).attention;
  const disputed = queue.filter((item) => item.kind === "DISPUTED").length;
  add(queue.length, "hours entry needs Trivium", "hours entries need Trivium", {
    detail: disputed > 0 ? `${disputed} disputed by the coach` : "Flagged, overdue or answered entries, and clocks left running",
    href: HOURS,
    action: "Review hours",
  });
  add(requests?.ok ? requests.data.length : 0, "placement is blocked by a check", "placements are blocked by a check", {
    detail: "The coach accepted, but is not placed until you decide.",
    href: REVIEW,
    action: "Review placements",
  });
  const held = flags?.ok ? flags.data.filter((flag) => flag.held).length : 0;
  add(flags?.ok ? flags.data.length : 0, "placed coach has a lapsed check", "lapsed checks on placed coaches", {
    detail: held > 0 ? `New shifts are on hold for ${held}` : "New shifts are held once the 14 days are over.",
    href: `${REVIEW}#flags`,
    action: "Review checks",
  });
  add(waiting, "coach is waiting for a club", "coaches are waiting for a club", {
    detail: pool?.ok && pool.data.content[0]?.daysWaiting ? `The longest has waited ${days(pool.data.content[0].daysWaiting)}.` : undefined,
    href: POOL,
    action: "Place coaches",
  });
  if (summary.ok) {
    add(summary.data.complianceAlerts, "work authorization ends within 90 days", "work authorizations end within 90 days", {
      detail: "Including dates that have passed.",
      href: "/dashboard/ops/compliance?show=due",
      action: "See dates",
    });
    add(summary.data.newLeads, "new lead", "new leads", { href: "/dashboard/ops/leads", action: "Read leads" });
  }
  add(applied, "applicant to look at", "applicants to look at", {
    detail: "In Applied, not screened yet.",
    href: `${HIRING}?stage=APPLIED`,
    action: "Open hiring",
  });

  return (
    <DashboardPage
      title="Home"
      description="What needs Trivium today, across every club."
      actions={
        <>
          <PageLink href="/dashboard/ops/jobs/new" className={primaryButton}>
            New job
          </PageLink>
          <PageLink href="/dashboard/ops/directory" className={outlineButton}>
            Find a coach or club
          </PageLink>
        </>
      }
    >
      {failed ? <LoadError what="part of this page" status={failed} /> : null}
      <AttentionList items={items} unsure={failed !== null} />
      {summary.ok ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Active placements" value={summary.data.totalPlacements} href="/dashboard/ops/placements" />
          <StatCard label="Published jobs" value={summary.data.activeJobs} href="/dashboard/ops/jobs" />
          {applicants.ok ? <StatCard label="Applicants in all stages" value={applicants.data.totalElements} href={HIRING} /> : null}
          <StatCard
            label="Entries waiting for approval"
            value={summary.data.pendingTimesheets}
            href={canOpen(me, HOURS) ? HOURS : undefined}
          />
        </div>
      ) : null}
      {applicants.ok ? (
        <section aria-labelledby="latest-applicants" className="grid gap-3">
          <SectionHeading id="latest-applicants" text="Latest applicants" href={HIRING} link="All applicants" />
          {applicants.data.content.length === 0 ? (
            <EmptyState title="No applicants yet" body="People who apply for published jobs appear here." />
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
              {applicants.data.content.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
                  <span>
                    <PageLink href={`${HIRING}?applicationId=${row.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                      {row.displayName || "Applicant"}
                    </PageLink>
                    <span className="block pb-2 text-ink-muted">{[row.jobTitle, row.organizationName].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="flex items-center gap-3 text-ink-muted">
                    {formatDay(row.createdAt)}
                    <StatusBadge label={stageLabel(row.status)} tone={row.status === "APPLIED" ? "waiting" : "active"} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </DashboardPage>
  );
}

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;
