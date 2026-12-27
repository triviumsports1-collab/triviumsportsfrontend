import Link from "next/link";
import { ApproveStaffButton, CancelInvitationButton, RegenerateLinkButton } from "@/components/saas/confirm-button";
import { DisableStaffButton } from "@/components/saas/disable-staff-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { DataTable } from "@/components/saas/data-table";
import { InviteStaffButton } from "@/components/saas/invite-staff-button";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { MfaStatus, PageResponse, StaffAccount, StaffInvitation } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { accountLabel } from "@/lib/auth/roles";
import { STAFF_ROLE_LABEL } from "@/lib/saas/staff-roles";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { invitationBadge, statusBadge } from "@/lib/saas/status";
import { primaryButton } from "@/lib/ui-classes";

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

const LIST = "/dashboard/admin/staff";
/** The two lists on this page turn on their own, so each address keeps the other's page. */
const listPage = (page: number) => (page > 1 ? page : undefined);
const ACCOUNT_COLUMNS = [
  { label: "Person" },
  { label: "Role" },
  { label: "Status" },
  { label: "Since" },
  { label: "Actions", hidden: true },
];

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
          className={primaryButton}
        >
          Set up two-step sign-in
        </Link>
      </DashboardPage>
    );
  }
  const query = await searchParams;
  const invitationPage = apiPage(query.page);
  const accountPage = apiPage(query.accounts);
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
    <DashboardPage
      title="Staff"
      description="Everyone on the Trivium Sports team, and the people invited to join it."
      actions={invitations ? <InviteStaffButton /> : null}
    >
      <section aria-labelledby="accounts" className="space-y-4">
        <h2 id="accounts" className="text-lg font-semibold text-ink">
          Accounts
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-muted">
          Disable an account as soon as someone leaves or a password may be in the wrong hands.
        </p>
        <DataTable label="Staff accounts" columns={ACCOUNT_COLUMNS}>
          {accounts.content.map((row) => (
            <tr key={row.id} className="border-t border-line">
              <td className="px-4 py-3 font-medium text-ink">
                {row.email}
                {row.you ? <span className="font-normal text-ink-muted"> (you)</span> : null}
              </td>
              <td className="whitespace-nowrap px-4 py-3">{accountLabel(row.role)}</td>
              <td className="px-4 py-3">
                <StatusBadge {...statusBadge(row.status)} />
              </td>
              <td className="whitespace-nowrap px-4 py-3">{day.format(new Date(row.createdAt))}</td>
              <td className="px-4 py-2 text-right">
                {row.canDisable ? (
                  <DisableStaffButton id={row.id} email={row.email} superAdmin={row.role === "SUPER_ADMIN"} />
                ) : null}
              </td>
            </tr>
          ))}
        </DataTable>
        <Pager
          slice={serverSlice(accounts)}
          label="Pages of accounts"
          href={(page) => withQuery(LIST, { accounts: listPage(page), page: listPage(invitationPage + 1) })}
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
      <Pager
        slice={serverSlice(list)}
        label="Pages of invitations"
        href={(page) => withQuery(LIST, { accounts: listPage(accountPage + 1), page: listPage(page) })}
      />
    </>
  );
}
