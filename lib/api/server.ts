import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ApiProblemError, isRecord, parseProblem } from "@/lib/api/problem";
import type { Me } from "@/lib/api/types";
import { areaOf, can, canEnter, canOpen, fallbackFor, type Action, type Area, type PageRoute } from "@/lib/auth/access";
import { isRole } from "@/lib/auth/roles";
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

type MeResult = { ok: true; me: Me } | { ok: false; status: number; payload: unknown };

/** `/me`, asked once per page however many layouts and guards need it. */
const loadMe = cache(async (): Promise<MeResult> => {
  if (!(await readAccessToken())) {
    return { ok: false, status: 401, payload: null };
  }
  const response = await springFetch("/api/v1/me");
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, status: response.status, payload };
  }
  if (!isRecord(payload) || typeof payload.role !== "string" || !isRole(payload.role)) {
    return { ok: false, status: 401, payload: null };
  }
  return { ok: true, me: payload as Me };
});

/**
 * The signed-in person, or null when nobody is. Any other failure is raised, so a short outage shows an error with a
 * retry instead of sending the person to sign in.
 */
export async function getMe(): Promise<Me | null> {
  const result = await loadMe();
  if (result.ok) {
    return result.me;
  }
  if (result.status === 401 || result.status === 403) {
    return null;
  }
  throw new ApiProblemError({ detail: "Your account could not be loaded. Try again in a minute." }, result.status);
}

export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) {
    redirect("/login");
  }
  return me;
}

/** Guards one dashboard page. Someone who may not open it goes to the nearest page they can use. */
export async function requirePage(page: PageRoute): Promise<Me> {
  const me = await requireMe();
  if (me.mfaPending) {
    redirect("/dashboard/security");
  }
  if (!canOpen(me, page)) {
    redirect(fallbackFor(me, areaOf(page)));
  }
  return me;
}

/** Guards a section's layout. Its pages still guard themselves: layouts do not run again on every navigation. */
export async function requireArea(area: Area): Promise<Me> {
  const me = await requireMe();
  if (me.mfaPending) {
    redirect("/dashboard/security");
  }
  if (!canEnter(me, area)) {
    redirect(fallbackFor(me, area));
  }
  return me;
}

/**
 * `springFetch` for server actions and downloads, which anyone signed in can call directly. Without the right to
 * `action` nothing is sent and the answer is the API's own kind of refusal, so callers handle both the same way.
 */
export async function actionFetch(action: Action, path: string, init: RequestInit = {}): Promise<Response> {
  const result = await loadMe();
  if (!result.ok) {
    return Response.json(result.payload, { status: result.status });
  }
  if (!can(result.me, action)) {
    return Response.json({ title: "Forbidden", status: 403, detail: "Your account cannot do this." }, { status: 403 });
  }
  return springFetch(path, init);
}
