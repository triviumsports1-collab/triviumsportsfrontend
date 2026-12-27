import { ClubSwitcher } from "@/components/saas/club-switcher";
import { RemovePersonButton } from "@/components/saas/confirm-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { InvitationList } from "@/components/saas/invitation-list";
import { InviteButton } from "@/components/saas/invite-button";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { ClubPerson, Invitation, PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { chooseClub } from "@/lib/saas/club-page";
import { serverSlice, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/club/people");

const PATH = "/dashboard/club/people";

function roleLabel(person: ClubPerson): string {
  if (person.role === "CLUB_BILLING") return "Billing";
  return person.memberRole === "CLUB_ADMIN" ? "Administrator" : "Staff";
}

export default async function ClubPeoplePage({ searchParams }: { searchParams: Promise<{ org?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/club/people");
  const params = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/people", params.org);
  if (!club) return <NoClub title="People" failed={failed} />;
  if (!me.features?.invitations) {
    return (
      <DashboardPage title="People">
        <EmptyState title="Nothing to show yet" body="Contact Trivium Sports if a colleague needs access to your club." />
      </DashboardPage>
    );
  }
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0);
  const [people, invitations] = await Promise.all([
    loadJson<ClubPerson[]>(`/api/v1/organizations/${club.id}/people`),
    loadJson<PageResponse<Invitation>>(`/api/v1/organizations/${club.id}/invitations?page=${page}`),
  ]);
  const verified = club.verificationStatus === "VERIFIED";
  return (
    <DashboardPage
      title="People"
      description={`Who can sign in for ${club.name}. To add a coach, contact Trivium Sports.`}
      actions={
        people.ok && verified ? <InviteButton label="Invite a colleague" kind="club" ownClub={{ id: club.id, name: club.name }} primary /> : null
      }
    >
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {people.ok && !verified ? (
        <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm">
          Trivium Sports is still checking your club. You can invite colleagues once that is done.
        </p>
      ) : null}
      {people.ok ? (
        <ul aria-label="People" className="divide-y divide-line rounded-2xl border border-line bg-white">
          {people.data.map((person) => (
            <li key={person.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 max-w-full">
                <p className="break-words font-medium">
                  {person.email}
                  {person.email === me.email ? <span className="font-normal text-ink-muted"> (you)</span> : null}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  {roleLabel(person)}
                  {person.active ? null : <StatusBadge label="Account disabled" tone="quiet" />}
                </p>
              </div>
              {person.removable ? <RemovePersonButton organizationId={club.id} userId={person.userId} email={person.email} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <LoadError what="the people of your club" status={people.status} />
      )}
      <section aria-labelledby="invitations" className="grid gap-3">
        <h2 id="invitations" className="text-lg font-semibold">
          Invitations
        </h2>
        {!invitations.ok ? (
          <LoadError what="invitations" status={invitations.status} />
        ) : invitations.data.content.length === 0 ? (
          <EmptyState title="No invitations" body="People you invite appear here until they accept." />
        ) : (
          <InvitationList rows={invitations.data.content} clubId={club.id} />
        )}
        {invitations.ok ? (
          // The address counts pages from 0, as it always has here.
          <Pager
            slice={serverSlice(invitations.data)}
            label="Pages of invitations"
            href={(next) => withQuery(PATH, { org: club.id, page: next > 1 ? next - 1 : undefined })}
          />
        ) : null}
      </section>
    </DashboardPage>
  );
}
