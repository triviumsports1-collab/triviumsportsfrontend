import Link from "next/link";
import { ClearPlacementDefaultButton } from "@/components/saas/clear-placement-default-button";
import { CancelInvitationButton, RegenerateLinkButton } from "@/components/saas/confirm-button";
import type { Invitation, InvitationAccess, InvitationStatus, PlacementDefaultSummary } from "@/lib/api/types";
import { CLUB_ACCESS_LABEL } from "@/lib/saas/invite-message";

export const ACCESS_LABEL: Record<InvitationAccess, string> = CLUB_ACCESS_LABEL;

const STATUS: Record<InvitationStatus, { label: string; tone: string }> = {
  AWAITING_APPROVAL: { label: "Waiting for approval", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  // Open and waiting to be accepted, whatever happened to the email; the row says if it was not sent.
  SENDING: { label: "Pending", tone: "border-line bg-canvas text-ink" },
  SENT: { label: "Pending", tone: "border-line bg-canvas text-ink" },
  NOT_SENT: { label: "Pending", tone: "border-line bg-canvas text-ink" },
  EXPIRED: { label: "Expired", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  ACCEPTED: { label: "Accepted", tone: "border-brand bg-brand/15 text-ink" },
  CANCELLED: { label: "Revoked", tone: "border-line bg-white text-ink-muted" },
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
  return `${row.status === "EXPIRED" ? "Expired" : "Expires"} ${day.format(new Date(row.expiresAt))}`;
}

const DROPPED: Record<NonNullable<PlacementDefaultSummary["droppedReason"]>, string> = {
  EXPIRED: "not made: the invitation expired",
  REVOKED: "not made: the invitation was revoked",
  CLEARED: "removed",
  NOT_APPLIED: "could not be made when they accepted; place them from the Talent Pool",
  NEEDS_REVIEW: "waiting in Needs review: a readiness check blocked it",
};

function defaultLine(value: PlacementDefaultSummary): string {
  const where = [value.organizationName ?? "Club", value.roleLabel, value.startsOn ? `from ${value.startsOn}` : null]
    .filter(Boolean)
    .join(" · ");
  if (value.state === "APPLIED") return `Placed on accept: ${where}`;
  if (value.state === "PENDING") return `Placement on accept: ${where}`;
  if (value.state === "NEEDS_REVIEW") return `Placement ${DROPPED.NEEDS_REVIEW} (${where})`;
  return `Placement ${DROPPED[value.droppedReason ?? "CLEARED"]} (${where})`;
}

/**
 * @param clubId set when a club looks at its own invitations
 * @param canPlace Trivium placement staff: may remove a pending default placement
 */
export function InvitationList({ rows, clubId, canPlace = false }: { rows: Invitation[]; clubId?: string; canPlace?: boolean }) {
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
              {row.placementDefault ? (
                <p className="mt-1 break-words text-sm text-ink">
                  {defaultLine(row.placementDefault)}
                  {canPlace && row.placementDefault.placementId ? (
                    <>
                      {" · "}
                      <Link
                        href={`/dashboard/ops/placements/${row.placementDefault.placementId}`}
                        className="font-medium underline decoration-brand underline-offset-4"
                      >
                        Open placement
                      </Link>
                    </>
                  ) : null}
                </p>
              ) : null}
              {row.status === "NOT_SENT" ? (
                <p className="mt-1 text-sm text-red-800">
                  No email went out. Check the address, then use Regenerate link to share a new link yourself.
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={row.status} />
              {open && row.canSendAgain ? <RegenerateLinkButton id={row.id} email={email} from={clubId ?? "ops"} /> : null}
              {open ? <CancelInvitationButton id={row.id} email={email} from={clubId ?? "ops"} /> : null}
              {open && canPlace && row.placementDefault?.state === "PENDING" ? (
                <ClearPlacementDefaultButton invitationId={row.id} />
              ) : null}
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
