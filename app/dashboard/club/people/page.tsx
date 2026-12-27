import Link from "next/link";
import { RemovePersonButton } from "@/components/saas/confirm-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { InvitationList, Pages } from "@/components/saas/invitation-list";
import { InviteButton } from "@/components/saas/invite-button";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { ClubPerson, Invitation, Organization, PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/club/people");

function roleLabel(person: ClubPerson): string {
  if (person.role === "CLUB_BILLING") {
    return "Billing";
  }
  return person.memberRole === "CLUB_ADMIN" ? "Administrator" : "Staff";
}

export default async function ClubPeoplePage({ searchParams }: { searchParams: Promise<{ org?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/club/people");
  const params = await searchParams;
  const orgsRes = await springFetch("/api/v1/organizations");
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const org = orgs.find((candidate) => candidate.id === params.org) ?? orgs[0];
  if (!org || !me.features?.invitations) {
    return (
      <DashboardPage title="People">
        {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
        <EmptyState title="Nothing to show yet" body="Contact Trivium Sports if a colleague needs access to your club." />
      </DashboardPage>
    );
  }
  const requested = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0);
  const [peopleRes, invitationsRes] = await Promise.all([
    springFetch(`/api/v1/organizations/${org.id}/people`),
    springFetch(`/api/v1/organizations/${org.id}/invitations?page=${requested}`),
  ]);
  // Staff and billing colleagues are members too, but only administrators see this list.
  const allowed = peopleRes.status !== 403;
  const people = allowed ? await readJson<ClubPerson[]>(peopleRes) : [];
  const invitations = allowed ? await readJson<PageResponse<Invitation>>(invitationsRes) : null;
  const verified = org.verificationStatus === "VERIFIED";
  return (
    <DashboardPage title="People">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {orgs.length > 1 ? (
        <nav aria-label="Choose club" className="flex flex-wrap gap-2">
          {orgs.map((candidate) => (
            <Link
              key={candidate.id}
              href={`/dashboard/club/people?org=${candidate.id}`}
              aria-current={candidate.id === org.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                candidate.id === org.id ? "border-brand bg-brand text-ink" : "border-line bg-white"
              }`}
            >
              {candidate.name}
            </Link>
          ))}
        </nav>
      ) : null}
      {!invitations ? (
        <EmptyState title="For administrators" body="Ask an administrator of your club to add or remove people." />
      ) : (
        <>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted">
            Who can sign in for {org.name}. To add a coach, contact Trivium Sports.
          </p>
          {verified ? (
            <InviteButton label="Invite a colleague" kind="club" ownClub={{ id: org.id, name: org.name }} primary />
          ) : (
            <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink">
              Trivium Sports is still checking your club. You can invite colleagues once that is done.
            </p>
          )}
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {people.map((person) => (
              <li key={person.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 max-w-full">
                  <p className="break-words font-medium text-ink">
                    {person.email}
                    {person.email === me.email ? <span className="font-normal text-ink-muted"> (you)</span> : null}
                  </p>
                  <p className="text-sm text-ink-muted">
                    {roleLabel(person)}
                    {person.active ? "" : " · account disabled"}
                  </p>
                </div>
                {person.removable ? (
                  <RemovePersonButton organizationId={org.id} userId={person.userId} email={person.email} />
                ) : null}
              </li>
            ))}
          </ul>
          <h2 className="text-lg font-semibold text-ink">Invitations</h2>
          {invitations.content.length === 0 ? (
            <EmptyState title="No invitations" body="People you invite appear here until they accept." />
          ) : (
            <InvitationList rows={invitations.content} clubId={org.id} />
          )}
          <Pages
            page={invitations.page}
            size={invitations.size}
            total={invitations.totalElements}
            href={(page) => `/dashboard/club/people?org=${org.id}&page=${page}`}
          />
        </>
      )}
    </DashboardPage>
  );
}
