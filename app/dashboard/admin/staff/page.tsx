import Link from "next/link";
import { ApproveStaffButton, CancelInvitationButton, RegenerateLinkButton } from "@/components/saas/confirm-button";
import { DisableStaffButton } from "@/components/saas/disable-staff-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import { InviteStaffButton } from "@/components/saas/invite-staff-button";
import { StatusBadge } from "@/components/saas/status-badge";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { MfaStatus, PageResponse, StaffAccount, StaffInvitation } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { accountLabel } from "@/lib/auth/roles";
import { STAFF_ROLE_LABEL } from "@/lib/saas/staff-roles";
import { invitationBadge, statusBadge } from "@/lib/saas/status";

export const metadata = pageMetadata("/dashboard/admin/staff");

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function people(row: StaffInvitation): string {
  if (row.withoutApproval === "BOOTSTRAP") {
    return "From the server settings";
  }
  if (row.withoutApproval === "ONLY_SUPER_ADMIN") {
    return `Invited by ${row.invitedBy}, the only super admin then`;
  }
  return `Invited by ${row.invitedBy}${row.approvedBy ? ` · approved by ${row.approvedBy}` : ""}`;
}

function when(row: StaffInvitation): string {
  if (row.status === "ACCEPTED" && row.acceptedAt) {
    return `Accepted ${day.format(new Date(row.acceptedAt))}`;
  }
  if (row.status === "AWAITING_APPROVAL") {
    return `Approve by ${day.format(new Date(row.expiresAt))}`;
  }
  return `Invited ${day.format(new Date(row.createdAt))}`;
}

function pageNumber(value: string | undefined): number {
  return Math.max(0, Number.parseInt(value ?? "0", 10) || 0);
}

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ page?: string; accounts?: string }> }) {
  const me = await requirePage("/dashboard/admin/staff");
  const mfa = await readJson<MfaStatus>(await springFetch("/api/v1/me/mfa"));
  if (!mfa.enabled) {
    return (
      <DashboardPage title="Staff">
        <p className="max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink">
          Managing staff needs two-step sign-in on your own account first.
        </p>
        <Link
          href="/dashboard/security"
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-ink"
        >
          Set up two-step sign-in
        </Link>
      </DashboardPage>
    );
  }
  const query = await searchParams;
  const invitationPage = pageNumber(query.page);
  const accountPage = pageNumber(query.accounts);
  const [accounts, invitations] = await Promise.all([
    springFetch(`/api/v1/admin/staff-accounts?page=${accountPage}`).then((response) =>
      readJson<PageResponse<StaffAccount>>(response),
    ),
    me.features?.invitations
      ? springFetch(`/api/v1/admin/staff-invitations?page=${invitationPage}`).then((response) =>
          readJson<PageResponse<StaffInvitation>>(response),
        )
      : null,
  ]);
  return (
    <DashboardPage title="Staff">
      <section aria-labelledby="accounts" className="space-y-4">
        <h2 id="accounts" className="text-lg font-semibold text-ink">
          Accounts
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          Everyone on the Trivium Sports team. Disable an account as soon as someone leaves or a password may be in the
          wrong hands.
        </p>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {accounts.content.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
              <div className="min-w-0 max-w-full">
                <p className="break-words font-medium text-ink">{row.email}</p>
                <p className="mt-1 text-sm text-ink-muted">
                  {[accountLabel(row.role), `Since ${day.format(new Date(row.createdAt))}`, row.you ? "You" : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {row.status === "DISABLED" ? (
                <StatusBadge {...statusBadge(row.status)} />
              ) : null}
              {row.canDisable ? (
                <DisableStaffButton id={row.id} email={row.email} superAdmin={row.role === "SUPER_ADMIN"} />
              ) : null}
            </li>
          ))}
        </ul>
        <Pages
          page={accounts.page}
          size={accounts.size}
          total={accounts.totalElements}
          href={(page) => `/dashboard/admin/staff?accounts=${page}&page=${invitationPage}`}
        />
      </section>
      <section aria-labelledby="invitations" className="space-y-4">
        <h2 id="invitations" className="text-lg font-semibold text-ink">
          Invitations
        </h2>
        {invitations ? (
          <StaffInvitations list={invitations} accountPage={accountPage} />
        ) : (
          <EmptyState title="Invitations are switched off" body="They can be switched on in the server settings." />
        )}
      </section>
    </DashboardPage>
  );
}

function StaffInvitations({ list, accountPage }: { list: PageResponse<StaffInvitation>; accountPage: number }) {
  return (
    <>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Finance and admin accounts need a second super admin to approve them
        before anything is sent. Links work once, for 24 hours, and are shown to you once to share.
      </p>
      <InviteStaffButton />
      {list.content.length === 0 ? (
        <EmptyState title="No staff invitations" body="People you invite to the team appear here." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {list.content.map((row) => {
            const open = row.status !== "ACCEPTED" && row.status !== "CANCELLED";
            const email = row.email ?? "Address removed after 90 days";
            const role = STAFF_ROLE_LABEL[row.access];
            return (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div className="min-w-0 max-w-full">
                  <p className="break-words font-medium text-ink">{row.name ? `${row.name} · ${email}` : email}</p>
                  <p className="mt-1 break-words text-sm text-ink-muted">{[role, when(row), people(row)].join(" · ")}</p>
                  {row.status === "AWAITING_APPROVAL" && !row.canApprove ? (
                    <p className="mt-1 text-sm text-ink">You asked for this, so another super admin has to approve it.</p>
                  ) : null}
                  {row.status === "NOT_SENT" ? (
                    <p className="mt-1 text-sm text-red-800">
                      No email went out. Check the address, then use Regenerate link to share a new link yourself.
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge {...invitationBadge(row.status)} />
                  {row.canApprove ? (
                    <ApproveStaffButton id={row.id} email={email} role={role} invitedBy={row.invitedBy ?? ""} />
                  ) : null}
                  {row.canSendAgain ? <RegenerateLinkButton id={row.id} email={email} from="staff" /> : null}
                  {open ? <CancelInvitationButton id={row.id} email={email} from="staff" /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pages page={list.page} size={list.size} total={list.totalElements} href={(page) => `/dashboard/admin/staff?page=${page}&accounts=${accountPage}`} />
    </>
  );
}
