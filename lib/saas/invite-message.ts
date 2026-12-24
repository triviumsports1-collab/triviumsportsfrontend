import type { InvitationAccess, StaffAccess } from "@/lib/api/types";
import { STAFF_ROLE_LABEL } from "@/lib/saas/staff-roles";

/**
 * The words that go with a shared invite link (WhatsApp, email). They reach people outside the product, so this file
 * is checked by scripts/phrase-denylist.js like public copy is.
 */

export const CLUB_ACCESS_LABEL: Record<InvitationAccess, string> = {
  ADMIN: "Administrator",
  STAFF: "Staff",
  BILLING: "Billing",
  COACH: "Coach",
};

export function roleLabel(access: InvitationAccess | StaffAccess): string {
  return access in CLUB_ACCESS_LABEL
    ? CLUB_ACCESS_LABEL[access as InvitationAccess]
    : STAFF_ROLE_LABEL[access as StaffAccess];
}

type Invite = {
  url: string;
  /** Who it is from: a club's name, or none for the Trivium Sports team. */
  organizationName?: string | null;
  name?: string | null;
  expiresAt: Date;
};

const UNTIL = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function joining(organizationName?: string | null): string {
  return organizationName ? `${organizationName} on Trivium Sports` : "Trivium Sports";
}

export function inviteMessage({ url, organizationName, name, expiresAt }: Invite): string {
  const hello = name ? `Hi ${name}, you're` : "You're";
  return `${hello} invited to join ${joining(organizationName)}. Open this link to accept and choose your password. It works once, until ${UNTIL.format(expiresAt)}:\n${url}`;
}

export function inviteSubject(organizationName?: string | null): string {
  return `Your invitation to join ${joining(organizationName)}`;
}

export function whatsappHref(invite: Invite): string {
  return `https://wa.me/?text=${encodeURIComponent(inviteMessage(invite))}`;
}

export function mailtoHref(recipient: string | null | undefined, invite: Invite): string {
  const to = recipient ? encodeURIComponent(recipient).replace(/%40/g, "@") : "";
  return `mailto:${to}?subject=${encodeURIComponent(inviteSubject(invite.organizationName))}&body=${encodeURIComponent(inviteMessage(invite))}`;
}

/** "28 Dec 2026, 3:30 PM (in 7 days)", in the viewer's own time zone. */
export function expiryText(expiresAt: Date, now: Date = new Date()): string {
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(expiresAt);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(expiresAt);
  return `Expires ${date}, ${time} (${relative(expiresAt, now)})`;
}

function relative(expiresAt: Date, now: Date): string {
  const minutes = Math.round((expiresAt.getTime() - now.getTime()) / 60000);
  const words = new Intl.RelativeTimeFormat("en", { numeric: "always" });
  if (Math.abs(minutes) < 60) return words.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return words.format(hours, "hour");
  return words.format(Math.round(hours / 24), "day");
}
