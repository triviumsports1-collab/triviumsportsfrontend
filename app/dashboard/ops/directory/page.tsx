import Link from "next/link";
import { VerifyClubButton } from "@/components/saas/confirm-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DirectorySearch } from "@/components/saas/directory-search";
import { EmptyState } from "@/components/saas/empty-state";
import { InviteButton } from "@/components/saas/invite-button";
import { PlaceCoachButton } from "@/components/saas/place-coach-button";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import type { OpsDirectory, OpsLead, Organization, PageResponse } from "@/lib/api/types";
import { OPS_ROLES, PLACEMENT_ROLES } from "@/lib/auth/roles";
import { statusLabel } from "@/lib/saas/labels";
import { placementPickers } from "@/lib/saas/placement-pickers";

export default async function OpsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const me = await requireRoles(OPS_ROLES);
  const invitations = me.features?.invitations === true;
  const { q } = await searchParams;
  const query = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const [directoryRes, playersRes, orgsRes] = await Promise.all([
    springFetch(`/api/v1/ops/directory${query}`),
    springFetch("/api/v1/ops/leads?audience=PLAYER&size=50"),
    springFetch("/api/v1/organizations"),
  ]);
  const directory = await readJson<OpsDirectory>(directoryRes);
  const playerLeads = await readJson<PageResponse<OpsLead>>(playersRes);
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const players = Array.isArray(playerLeads.content) ? playerLeads.content : [];
  const placement = await placementPickers(me, orgs);
  return (
    <DashboardPage title="User directory">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm text-ink-muted">
        Registered coaches and clubs. Player intakes from the public form are listed below — full CRM is under Leads / Players.
      </p>
      <DirectorySearch defaultQuery={q ?? ""} />
      {invitations ? (
        <div className="flex flex-wrap gap-2">
          <InviteButton label="Invite to a club" kind="club" clubs={orgs.map(({ id, name }) => ({ id, name }))} primary />
          <InviteButton label="Invite a coach" kind="coach" placement={placement} />
        </div>
      ) : null}
      <h2 className="text-lg font-semibold text-ink">Coaches</h2>
      {directory.coaches.length === 0 ? (
        <EmptyState title="No coaches match" body="Try another email, or invite the coach." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Coach</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Placement</th>
              </tr>
            </thead>
            <tbody>
              {directory.coaches.map((coach) => (
                <tr key={coach.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    {coach.displayName ? <span className="block font-medium">{coach.displayName}</span> : null}
                    <span className={coach.displayName ? "text-ink-muted" : undefined}>{coach.email}</span>
                  </td>
                  <td className="px-4 py-3">{statusLabel(coach.status)}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{coach.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3">
                    {coach.status === "ACTIVE" && PLACEMENT_ROLES.includes(me.role) ? (
                      <PlaceCoachButton coachId={coach.id} name={coach.displayName || coach.email} organizations={orgs} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 className="text-lg font-semibold text-ink">Clubs</h2>
      {directory.clubs.length === 0 ? (
        <EmptyState title="No clubs match" body={invitations ? "Invite someone to a new club above." : "Create a club profile from a club account, then it appears here."} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Club</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Verification</th>
                <th className="px-4 py-3 font-medium">Contact</th>
              </tr>
            </thead>
            <tbody>
              {directory.clubs.map((club) => (
                <tr key={club.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/dashboard/ops/clubs/${club.id}`} className="underline decoration-brand underline-offset-4">
                      {club.name}
                    </Link>
                    <span className="block text-sm font-normal text-ink-muted">Coaches and venues</span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {[club.city, club.state].filter(Boolean).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {club.verificationStatus === "VERIFIED" ? (
                      "Verified"
                    ) : (
                      <div className="flex items-center gap-3">
                        <span>Not verified</span>
                        {invitations ? <VerifyClubButton organizationId={club.id} name={club.name} /> : null}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">{club.contactEmail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 className="text-lg font-semibold text-ink">Player intakes</h2>
      {players.length === 0 ? (
        <EmptyState title="No player intakes" body="Public player questionnaires appear here and under Players in the sidebar." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <a href={`/dashboard/ops/leads?audience=PLAYER&leadId=${player.id}`} className="font-medium hover:text-brand-deep">
                      {player.displayName || "Player"}
                    </a>
                  </td>
                  <td className="px-4 py-3">{player.email ?? "—"}</td>
                  <td className="px-4 py-3">{player.phone ?? "—"}</td>
                  <td className="px-4 py-3">{statusLabel(player.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardPage>
  );
}
