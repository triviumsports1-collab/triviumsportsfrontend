import type { Membership } from "@/lib/api/types";

/** What a person may do in their clubs, for showing only the tools that will work. The API still checks every call. */
export function clubAccess(memberships: readonly Membership[]) {
  return {
    manage: memberships.some((m) => m.manage),
    billing: memberships.some((m) => m.billing),
    admin: memberships.some((m) => m.memberRole === "CLUB_ADMIN"),
  };
}

/** Whether the person runs this club (shifts, venues, hours, hiring, people). */
export function managesClub(memberships: readonly Membership[] | undefined, organizationId: string): boolean {
  return (memberships ?? []).some((m) => m.organizationId === organizationId && m.manage);
}
