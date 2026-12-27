import Link from "next/link";
import { VerifyClubButton } from "@/components/saas/confirm-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { InviteButton } from "@/components/saas/invite-button";
import { LoadError } from "@/components/saas/load-error";
import { PlaceCoachButton } from "@/components/saas/place-coach-button";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { OpsDirectory, Organization } from "@/lib/api/types";
import { can, pageMetadata } from "@/lib/auth/access";
import { withQuery } from "@/lib/saas/paging";
import { placementPickers } from "@/lib/saas/placement-pickers";
import { statusBadge } from "@/lib/saas/status";
import { formatDate } from "@/lib/saas/time-format";
import { outlineButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/directory");

const PATH = "/dashboard/ops/directory";
/** The API returns at most this many of each; a search finds the others. */
const MOST = 50;

export default async function OpsDirectoryPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const me = await requirePage("/dashboard/ops/directory");
  const invitations = me.features?.invitations === true;
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 100) || undefined;
  const [directory, organizations] = await Promise.all([
    loadJson<OpsDirectory>(withQuery("/api/v1/ops/directory", { q })),
    loadJson<Organization[]>("/api/v1/organizations"),
  ]);
  const orgs = organizations.ok ? organizations.data : [];
  const placement = await placementPickers(me, orgs);
  const coaches = directory.ok ? directory.data.coaches : [];
  const clubs = directory.ok ? directory.data.clubs : [];
  // A search that only finds clubs opens on the clubs.
  const showClubs = params.show === "clubs" || (params.show !== "coaches" && coaches.length === 0 && clubs.length > 0);
  const found = showClubs ? clubs : coaches;
  const count = (rows: unknown[]) => (directory.ok && rows.length < MOST ? rows.length : undefined);
  return (
    <DashboardPage
      title="Coaches and clubs"
      description={
        <>
          Everyone with an account. People who only filled in a public form are under{" "}
          <Link href="/dashboard/ops/leads" className={textLink}>
            Leads
          </Link>
          .
        </>
      }
      actions={
        invitations ? (
          <>
            <InviteButton label="Invite to a club" kind="club" clubs={orgs.map(({ id, name }) => ({ id, name }))} primary />
            <InviteButton label="Invite a coach" kind="coach" placement={placement} />
          </>
        ) : null
      }
    >
      {!organizations.ok ? <LoadError what="the club list" status={organizations.status} /> : null}
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-64 text-sm font-medium sm:max-w-md">
          Search
          <input
            key={q}
            type="search"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="Coach email or club name"
            className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
          />
        </label>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      <FilterLinks
        label="What to show"
        links={[
          { href: withQuery(PATH, { q, show: "coaches" }), label: "Coaches", count: count(coaches), active: !showClubs },
          { href: withQuery(PATH, { q, show: "clubs" }), label: "Clubs", count: count(clubs), active: showClubs },
        ]}
      />
      {!directory.ok ? <LoadError what="coaches and clubs" status={directory.status} /> : null}
      {directory.ok && found.length === 0 ? (
        <EmptyState
          title={showClubs ? "No clubs found" : "No coaches found"}
          body={q ? "Try another search." : invitations ? "Invite someone above." : "They appear here once they have an account."}
        />
      ) : null}
      {found.length === MOST ? <p className="text-sm text-ink-muted">Showing {MOST}. Search to find others.</p> : null}
      {!showClubs && coaches.length > 0 ? (
        <DataTable label="Coaches" columns={[{ label: "Coach" }, { label: "Account" }, { label: "Joined" }, { label: "Actions", hidden: true }]}>
          {coaches.map((coach) => (
            <tr key={coach.id} className="border-b border-line last:border-0">
              <td className="px-4 py-3">
                {coach.displayName ? <span className="block font-medium">{coach.displayName}</span> : null}
                <span className={coach.displayName ? "text-ink-muted" : undefined}>{coach.email}</span>
              </td>
              <td className="px-4 py-3">
                <StatusBadge {...statusBadge(coach.status)} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{formatDate(coach.createdAt.slice(0, 10))}</td>
              <td className="px-4 py-3 text-right">
                {coach.status === "ACTIVE" && can(me, "placements.change") ? (
                  <PlaceCoachButton coachId={coach.id} name={coach.displayName || coach.email} organizations={orgs} />
                ) : null}
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
      {showClubs && clubs.length > 0 ? (
        <DataTable label="Clubs" columns={[{ label: "Club" }, { label: "Location" }, { label: "Contact" }, { label: "Verification" }]}>
          {clubs.map((club) => (
            <tr key={club.id} className="border-b border-line last:border-0">
              <td className="px-4 py-3">
                <Link href={`/dashboard/ops/clubs/${club.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                  {club.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-ink-muted">{[club.city, club.state].filter(Boolean).join(", ") || "Not set"}</td>
              <td className="px-4 py-3">{club.contactEmail ?? "No contact"}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge {...statusBadge(club.verificationStatus)} />
                  {club.verificationStatus !== "VERIFIED" && invitations ? (
                    <VerifyClubButton organizationId={club.id} name={club.name} />
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
    </DashboardPage>
  );
}
