import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ApiProblemError, isRecord, parseProblem } from "@/lib/api/problem";
import type { Me } from "@/lib/api/types";
import { isRole, type Role } from "@/lib/auth/roles";
import { homeForRole } from "@/lib/auth/roles";
import { readAccessToken } from "@/lib/auth/session";
import { resolveSpringBase } from "@/lib/api/spring-base";

export async function springFetch(path: string, init: RequestInit = {}): Promise<Response> {
  await connection();
  const access = await readAccessToken();
  const requestHeaders = new Headers(init.headers);
  if (!requestHeaders.has("Content-Type") && init.body) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (access) {
    requestHeaders.set("Authorization", `Bearer ${access}`);
  }
  if (!requestHeaders.has("Cookie")) {
    const cookieHeader = (await cookies())
      .getAll()
      .map((item) => `${item.name}=${item.value}`)
      .join("; ");
    if (cookieHeader) {
      requestHeaders.set("Cookie", cookieHeader);
    }
  }
  const headerRecord: Record<string, string> = {};
  requestHeaders.forEach((value, key) => {
    headerRecord[key] = value;
  });
  return fetch(`${resolveSpringBase()}${path}`, {
    ...init,
    headers: headerRecord,
    cache: "no-store",
    next: { revalidate: 0 },
  });
}

export async function readJson<T>(response: Response, options?: { redirectOn401?: boolean }): Promise<T> {
  const payload: unknown = await response.json().catch(() => null);
  if (response.status === 401 && options?.redirectOn401 !== false) {
    redirect("/login");
  }
  if (!response.ok) {
    const problem = parseProblem(payload);
    if (response.status === 403 && problem?.type?.endsWith("/problems/mfa-required")) {
      redirect("/dashboard/security");
    }
    const detail =
      problem?.detail ??
      problem?.title ??
      `Could not complete the request (${response.status}).`;
    throw new ApiProblemError({ ...(problem ?? {}), detail, status: response.status }, response.status);
  }
  return payload as T;
}

export type Loaded<T> = { ok: true; data: T } | { ok: false; status: number };

/**
 * GET a dashboard resource and say whether it loaded, so pages can show an error panel instead of an empty list
 * when access is refused or the API fails (RBAC plan UX-02). A 401 still sends the person to sign in.
 */
export async function loadJson<T>(path: string): Promise<Loaded<T>> {
  const response = await springFetch(path);
  if (!response.ok) {
    if (response.status === 401) {
      redirect("/login");
    }
    if (response.status === 403) {
      const payload: unknown = await response.json().catch(() => null);
      if (parseProblem(payload)?.type?.endsWith("/problems/mfa-required")) {
        redirect("/dashboard/security");
      }
    }
    return { ok: false, status: response.status };
  }
  return { ok: true, data: (await response.json()) as T };
}

/**
 * The status to report when a dashboard request failed, else null. 404 is left out: on these pages it means
 * "not created yet", which the page already shows as an empty state.
 */
export function failedStatus(response: Response | null | undefined): number | null {
  if (!response || response.ok || response.status === 404) return null;
  return response.status;
}

export async function getMe(): Promise<Me | null> {
  const access = await readAccessToken();
  if (!access) {
    return null;
  }
  const response = await springFetch("/api/v1/me");
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    return null;
  }
  const payload = await readJson<Me>(response);
  if (!isRole(payload.role)) {
    return null;
  }
  return payload;
}

export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) {
    redirect("/login");
  }
  return me;
}

export async function requireRoles(allowed: readonly Role[]): Promise<Me> {
  const me = await requireMe();
  if (me.mfaPending) {
    redirect("/dashboard/security");
  }
  if (!allowed.includes(me.role)) {
    redirect(homeForRole(me.role));
  }
  return me;
}

export function asMe(value: unknown): Me | null {
  if (!isRecord(value) || typeof value.email !== "string" || typeof value.role !== "string") {
    return null;
  }
  if (!isRole(value.role)) {
    return null;
  }
  return {
    publicId: String(value.publicId ?? ""),
    email: value.email,
    role: value.role,
    status: String(value.status ?? ""),
    emailVerified: Boolean(value.emailVerified),
    mfaRequired: Boolean(value.mfaRequired),
    mfaPending: value.mfaPending === true,
    features: isRecord(value.features)
      ? {
          timeRequirePlacement: value.features.timeRequirePlacement === true,
          timeTimedEntries: value.features.timeTimedEntries === true,
          timeRequireVerifiedOrg: value.features.timeRequireVerifiedOrg === true,
          timeClock: value.features.timeClock === true,
          timeLocationCheck: value.features.timeLocationCheck === true,
          timeQr: value.features.timeQr === true,
          timeReviewWorkflow: value.features.timeReviewWorkflow === true,
          payLedger: value.features.payLedger === true,
          payPayouts: value.features.payPayouts === true,
          invitations: value.features.invitations === true,
          blogWrite: value.features.blogWrite === true,
          blogEdit: value.features.blogEdit === true,
          blogModerate: value.features.blogModerate === true,
          blogAdmin: value.features.blogAdmin === true,
        }
      : undefined,
  };
}
