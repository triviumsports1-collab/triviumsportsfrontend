import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { InvitationList } from "@/components/saas/invitation-list";
import { InviteButton } from "@/components/saas/invite-button";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { TalentPoolBanner } from "@/components/saas/talent-pool-banner";
import { loadJson, requirePage } from "@/lib/api/server";
import type { Invitation, Organization, PageResponse } from "@/lib/api/types";
import { can, pageMetadata } from "@/lib/auth/access";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { placementPickers } from "@/lib/saas/placement-pickers";

export const metadata = pageMetadata("/dashboard/ops/invitations");

const PATH = "/dashboard/ops/invitations";

export default async function OpsInvitationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requirePage("/dashboard/ops/invitations");
  if (!me.features?.invitations) {
    return (
      <DashboardPage title="Invitations">
        <EmptyState title="Invitations are switched off" body="They can be switched on in the server settings." />
      </DashboardPage>
    );
  }
  const [list, clubs] = await Promise.all([
    loadJson<PageResponse<Invitation>>(`/api/v1/ops/invitations?page=${apiPage((await searchParams).page)}`),
    loadJson<Organization[]>("/api/v1/organizations"),
  ]);
  const orgs = clubs.ok ? clubs.data : [];
  const placement = await placementPickers(me, orgs);
  const slice = list.ok ? serverSlice(list.data) : null;
  return (
    <DashboardPage
      title="Invitations"
      description="Everyone invited to a club or as a coach. Each link works once, for 7 days; sending it again replaces the earlier link."
      actions={
        <>
          <InviteButton label="Invite to a club" kind="club" clubs={orgs.map(({ id, name }) => ({ id, name }))} primary />
          <InviteButton label="Invite a coach" kind="coach" placement={placement} />
        </>
      }
    >
      {!clubs.ok ? <LoadError what="the clubs" status={clubs.status} /> : null}
      <TalentPoolBanner me={me} />
      {!list.ok ? <LoadError what="the invitations" status={list.status} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState title="No invitations yet" body="Invite someone above, or from Leads, Hiring or Coaches and clubs." />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <InvitationList rows={slice.items} canPlace={can(me, "placements.change")} />
          <Pager slice={slice} label="Pages of invitations" href={(page) => withQuery(PATH, { page: page > 1 ? page : undefined })} />
        </>
      ) : null}
    </DashboardPage>
  );
}
