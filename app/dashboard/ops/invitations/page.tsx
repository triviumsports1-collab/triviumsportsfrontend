import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { InvitationList, Pages } from "@/components/saas/invitation-list";
import { InviteButton } from "@/components/saas/invite-button";
import { LoadError } from "@/components/saas/load-error";
import { TalentPoolBanner } from "@/components/saas/talent-pool-banner";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { Invitation, Organization, PageResponse } from "@/lib/api/types";
import { can, pageMetadata } from "@/lib/auth/access";
import { placementPickers } from "@/lib/saas/placement-pickers";

export const metadata = pageMetadata("/dashboard/ops/invitations");

export default async function OpsInvitationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requirePage("/dashboard/ops/invitations");
  if (!me.features?.invitations) {
    return (
      <DashboardPage title="Invitations">
        <EmptyState title="Invitations are switched off" body="They can be switched on in the server settings." />
      </DashboardPage>
    );
  }
  const requested = Math.max(0, Number.parseInt((await searchParams).page ?? "0", 10) || 0);
  const [listRes, orgsRes] = await Promise.all([
    springFetch(`/api/v1/ops/invitations?page=${requested}`),
    springFetch("/api/v1/organizations"),
  ]);
  const list = await readJson<PageResponse<Invitation>>(listRes);
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const placement = await placementPickers(me, orgs);
  return (
    <DashboardPage title="Invitations">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <TalentPoolBanner me={me} />
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Everyone invited to a club or as a coach. Each link works once, for 7 days. Sending it again replaces the
        earlier link.
      </p>
      <div className="flex flex-wrap gap-2">
        <InviteButton label="Invite to a club" kind="club" clubs={orgs.map(({ id, name }) => ({ id, name }))} primary />
        <InviteButton label="Invite a coach" kind="coach" placement={placement} />
      </div>
      {list.content.length === 0 ? (
        <EmptyState title="No invitations here" body="Invite someone above, or from Leads, Hiring or the Directory." />
      ) : (
        <InvitationList rows={list.content} canPlace={can(me, "placements.change")} />
      )}
      <Pages page={list.page} size={list.size} total={list.totalElements} href={(page) => `/dashboard/ops/invitations?page=${page}`} />
    </DashboardPage>
  );
}
