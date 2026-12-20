import { CancelInvitationButton, SendAgainButton } from "@/components/saas/confirm-button";
import type { Invitation, InvitationAccess, InvitationStatus } from "@/lib/api/types";

export const ACCESS_LABEL: Record<InvitationAccess, string> = {
  ADMIN: "Administrator",
  STAFF: "Staff",
  BILLING: "Billing",
  COACH: "Coach",
};

const STATUS: Record<InvitationStatus, { label: string; tone: string }> = {
  AWAITING_APPROVAL: { label: "Waiting for approval", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  SENDING: { label: "Sending", tone: "border-line bg-canvas text-ink" },
  SENT: { label: "Sent", tone: "border-line bg-canvas text-ink" },
  NOT_SENT: { label: "Not sent", tone: "border-red-200 bg-red-50 text-red-800" },
  EXPIRED: { label: "Expired", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  ACCEPTED: { label: "Accepted", tone: "border-brand bg-brand/15 text-ink" },
  CANCELLED: { label: "Cancelled", tone: "border-line bg-white text-ink-muted" },
};

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function StatusPill({ status }: { status: InvitationStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${STATUS[status].tone}`}>
      {STATUS[status].label}
    </span>
  );
}

function when(row: Invitation): string {
  if (row.status === "ACCEPTED" && row.acceptedAt) {
    return `Accepted ${day.format(new Date(row.acceptedAt))}`;
  }
  if (row.status === "CANCELLED") {
    return `Invited ${day.format(new Date(row.createdAt))}`;
  }
  return `${row.status === "EXPIRED" ? "Expired" : "Link works until"} ${day.format(new Date(row.expiresAt))}`;
}

/** @param clubId set when a club looks at its own invitations */
export function InvitationList({ rows, clubId }: { rows: Invitation[]; clubId?: string }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const open = row.status !== "ACCEPTED" && row.status !== "CANCELLED";
        const email = row.email ?? "Address removed after 90 days";
        return (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
            <div className="min-w-0 max-w-full">
              <p className="break-words font-medium text-ink">{row.name ? `${row.name} · ${email}` : email}</p>
              <p className="mt-1 break-words text-sm text-ink-muted">
                {[ACCESS_LABEL[row.access], clubId ? null : row.organizationName, when(row), `by ${row.invitedBy}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {row.status === "NOT_SENT" ? (
                <p className="mt-1 text-sm text-red-800">The email could not be sent. Check the address, then send it again.</p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={row.status} />
              {open && row.canSendAgain ? <SendAgainButton id={row.id} email={email} from={clubId ?? "ops"} /> : null}
              {open ? <CancelInvitationButton id={row.id} email={email} from={clubId ?? "ops"} /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Pages({ page, size, total, href }: { page: number; size: number; total: number; href: (page: number) => string }) {
  if (total <= size) {
    return null;
  }
  const link = "inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium";
  return (
    <nav aria-label="Pages" className="flex items-center gap-3">
      {page > 0 ? <a className={link} href={href(page - 1)}>Newer</a> : null}
      <span className="text-sm text-ink-muted">
        Page {page + 1} of {Math.ceil(total / size)}
      </span>
      {(page + 1) * size < total ? <a className={link} href={href(page + 1)}>Older</a> : null}
    </nav>
  );
}
