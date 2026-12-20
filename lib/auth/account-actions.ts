"use server";

import { headers } from "next/headers";
import { fieldErrorMap, parseProblem } from "@/lib/api/problem";
import { springFetch } from "@/lib/api/server";
import { resolveSpringBase } from "@/lib/api/spring-base";
import type { InvitationAccess, StaffAccess } from "@/lib/api/types";
import { clientIpHeaders } from "@/lib/auth/session-response";

/** Password reset, email confirmation and invitations. All but the resend are for people who are not signed in. */
export type AccountResult = {
  ok: boolean;
  /** The link was already used, has expired or never existed. */
  linkGone?: boolean;
  detail?: string;
  fieldErrors?: Record<string, string>;
};

const TRY_AGAIN = "That did not go through. Check your connection and try again.";

async function toResult(request: Promise<Response>): Promise<AccountResult> {
  try {
    const response = await request;
    if (response.ok) {
      return { ok: true };
    }
    if (response.status === 410) {
      return { ok: false, linkGone: true };
    }
    const problem = parseProblem(await response.json().catch(() => null));
    const fieldErrors = fieldErrorMap(problem);
    // With field errors the general line only says "validation failed", so leave it out.
    const detail = Object.keys(fieldErrors).length > 0 || response.status >= 500 ? undefined : problem?.detail;
    return { ok: false, detail: detail ?? (Object.keys(fieldErrors).length > 0 ? undefined : TRY_AGAIN), fieldErrors };
  } catch {
    return { ok: false, detail: TRY_AGAIN };
  }
}

async function post(path: string, body: object): Promise<Response> {
  return fetch(`${resolveSpringBase()}/api/v1/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...clientIpHeaders({ headers: await headers() }) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

/** Succeeds for every address, so it never shows whether an account exists. */
export async function forgotPasswordAction(email: string): Promise<AccountResult> {
  return toResult(post("auth/forgot-password", { email }));
}

export async function resetPasswordAction(token: string, password: string): Promise<AccountResult> {
  return toResult(post("auth/reset-password", { token, password }));
}

export async function confirmEmailAction(token: string): Promise<AccountResult> {
  return toResult(post("auth/verify-email", { token }));
}

export type InvitationLookup = {
  access: InvitationAccess | StaffAccess;
  organizationName: string | null;
  maskedEmail: string;
  name: string | null;
  existingAccount: boolean;
};

export async function lookupInvitationAction(token: string): Promise<AccountResult & { invitation?: InvitationLookup }> {
  try {
    const response = await post("invitations/lookup", { token });
    if (response.ok) {
      return { ok: true, invitation: (await response.json()) as InvitationLookup };
    }
    return toResult(Promise.resolve(response));
  } catch {
    return { ok: false, detail: TRY_AGAIN };
  }
}

/** What they were invited as is not sent: the server takes it from the invitation. */
export async function acceptInvitationAction(input: {
  token: string;
  password: string;
  name?: string;
  adult?: boolean;
}): Promise<AccountResult> {
  return toResult(post("invitations/accept", input));
}

export async function resendConfirmationAction(): Promise<AccountResult> {
  return toResult(springFetch("/api/v1/me/verify-email/resend", { method: "POST" }));
}
