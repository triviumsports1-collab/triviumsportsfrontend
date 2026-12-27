"use server";

import { revalidatePath } from "next/cache";
import { ApiProblemError, fieldErrorMap } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { InvitationAccess, InvitationLink, PlacementTerms, StaffAccess } from "@/lib/api/types";

export type InvitationResult = {
  ok: boolean;
  id?: string;
  /** Staff only: nothing was sent yet, a second super admin has to approve. */
  waiting?: boolean;
  /** After making, approving or regenerating an invitation: the link to show once. */
  link?: InvitationLink;
  detail?: string;
  fieldErrors?: Record<string, string>;
};

const FAILED = "That did not go through. Try again.";

async function send(action: Action, method: string, path: string, body?: unknown): Promise<InvitationResult> {
  let response: Response;
  try {
    response = await actionFetch(action, path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    return { ok: false, detail: FAILED };
  }
  if (response.status === 204) {
    return { ok: true };
  }
  try {
    const payload = await readJson<(Partial<InvitationLink> & { id?: string }) | null>(response);
    const link = payload?.invitationId ? (payload as InvitationLink) : undefined;
    return { ok: true, id: payload?.id ?? link?.invitationId, waiting: payload?.status === "AWAITING_APPROVAL", link };
  } catch (error) {
    if (error instanceof ApiProblemError) {
      const fieldErrors = fieldErrorMap(error.problem);
      const hasFields = Object.keys(fieldErrors).length > 0;
      return { ok: false, detail: hasFields ? undefined : error.status >= 500 ? FAILED : error.problem.detail, fieldErrors };
    }
    // A redirect to the sign-in page has to pass through.
    throw error;
  }
}

function refresh() {
  for (const path of ["invitations", "leads", "hiring", "directory", "placements"]) {
    revalidatePath(`/dashboard/ops/${path}`);
  }
  revalidatePath("/dashboard/club/people");
  revalidatePath("/dashboard/admin/staff");
}

/** With a lead this can be repeated safely: one lead gives one club. */
export async function createClubAction(input: {
  name: string;
  city?: string;
  state?: string;
  leadId?: string;
}): Promise<InvitationResult> {
  const result = await send("clubs.manage", "POST", "/api/v1/ops/clubs", input);
  refresh();
  return result;
}

/** `asClub` is the club whose administrator is inviting; without it, Trivium invites. */
export async function inviteAction(input: {
  access: InvitationAccess;
  email: string;
  name?: string;
  organizationId?: string;
  leadId?: string;
  applicationId?: string;
  asClub?: boolean;
  /** Coach invitations from Trivium only: the placement made when they accept. */
  placementDefault?: PlacementTerms;
}): Promise<InvitationResult> {
  const { asClub, ...body } = input;
  const result = asClub
    ? await send("clubPeople.manage", "POST", `/api/v1/organizations/${input.organizationId}/invitations`, {
        access: input.access,
        email: input.email,
        name: input.name,
      })
    : await send("people.invite", "POST", "/api/v1/ops/invitations", body);
  refresh();
  return result;
}

export async function inviteStaffAction(input: {
  access: StaffAccess;
  email: string;
  name?: string;
}): Promise<InvitationResult> {
  const result = await send("staff.manage", "POST", "/api/v1/admin/staff-invitations", input);
  refresh();
  return result;
}

/** `from` is "ops", "staff", or the id of the club whose list it is. */
export async function changeInvitationAction(
  id: string,
  change: "resend" | "revoke" | "approve",
  from: string,
): Promise<InvitationResult> {
  const [action, base]: [Action, string] =
    from === "ops"
      ? ["people.invite", "/api/v1/ops/invitations"]
      : from === "staff"
        ? ["staff.manage", "/api/v1/admin/staff-invitations"]
        : ["clubPeople.manage", `/api/v1/organizations/${from}/invitations`];
  const result = await send(action, "POST", `${base}/${id}/${change}`);
  refresh();
  return result;
}

export async function disableStaffAccountAction(id: string, reason: string): Promise<InvitationResult> {
  const result = await send("staff.manage", "POST", `/api/v1/admin/staff-accounts/${id}/disable`, { reason });
  refresh();
  return result;
}

export async function removePersonAction(organizationId: string, userId: string): Promise<InvitationResult> {
  const result = await send("clubPeople.manage", "DELETE", `/api/v1/organizations/${organizationId}/members/${userId}`);
  refresh();
  return result;
}

export async function verifyClubAction(organizationId: string): Promise<InvitationResult> {
  const result = await send("clubs.manage", "PATCH", `/api/v1/organizations/${organizationId}`, { verificationStatus: "VERIFIED" });
  refresh();
  return result;
}
