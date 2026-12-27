import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { NeedsReplyBanner } from "@/components/saas/needs-reply-banner";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import { can, canInClub } from "@/lib/auth/access";
import type { Invoice, Organization, PageResponse, Shift, Timesheet } from "@/lib/api/types";

export default async function ClubHomePage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requirePage("/dashboard/club");
  const orgsRes = await springFetch("/api/v1/organizations");
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const { org: requestedOrgId } = await searchParams;
  const org = orgs.find((candidate) => candidate.id === requestedOrgId) ?? orgs[0];
  if (!org) {
    return (
      <DashboardPage title="Club workspace">
        {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
        <EmptyState title="No club profile yet" body="Create a club from the API or ops desk to assign courts and hours." />
      </DashboardPage>
    );
  }
  // Billing accounts and club staff may not read everything; ask only for what this person may see.
  const seesHours = can(me, "hours.review") && canInClub(me, org.id, "manage");
  const seesInvoices = canInClub(me, org.id, "billing");
  const [hoursRes, shiftRes, invoiceRes] = await Promise.all([
    seesHours ? springFetch(`/api/v1/organizations/${org.id}/timesheets`) : null,
    springFetch(`/api/v1/organizations/${org.id}/shifts`),
    seesInvoices ? springFetch(`/api/v1/organizations/${org.id}/invoices`) : null,
  ]);
  const hours = hoursRes?.ok ? await readJson<Timesheet[]>(hoursRes) : [];
  loadFailed ??= failedStatus(hoursRes);
  const shifts = shiftRes.ok ? await readJson<Shift[]>(shiftRes) : [];
  loadFailed ??= failedStatus(shiftRes);
  const invoices = invoiceRes?.ok ? await readJson<Invoice[]>(invoiceRes) : [];
  loadFailed ??= failedStatus(invoiceRes);
  // Only people who run a club may answer Trivium's questions about its hours.
  const runs = can(me, "hours.reply") ? orgs.filter((club) => canInClub(me, club.id, "manage")) : [];
  const needsReply = me.features?.timeQueries === true
    ? await Promise.all(
        runs.map(async (club) => {
          const response = await springFetch(`/api/v1/organizations/${club.id}/timesheets/search?needsReply=true&size=1`);
          return { club, count: response.ok ? (await readJson<PageResponse<Timesheet>>(response)).totalElements : 0 };
        }),
      )
    : [];
  return (
    <DashboardPage title={`${org.name} workspace`}>
      <ClubSwitcher clubs={orgs} current={org.id} path="/dashboard/club" />
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {needsReply
        .filter((item) => item.count > 0)
        .map(({ club, count }) => (
          <NeedsReplyBanner
            key={club.id}
            count={count}
            club={orgs.length > 1 ? club.name : undefined}
            href={`/dashboard/club/timesheets?org=${club.id}&status=NEEDS_REPLY`}
          />
        ))}
      <div className="grid gap-4 sm:grid-cols-3">
        {seesHours ? <Card label="Hour entries" value={String(hours.length)} /> : null}
        <Card label="Shifts" value={String(shifts.length)} />
        {seesInvoices ? <Card label="Invoices" value={String(invoices.length)} /> : null}
      </div>
    </DashboardPage>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
