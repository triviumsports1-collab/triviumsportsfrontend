import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { resolveSpringBase } from "@/lib/api/spring-base";
import { visitorAddress, visitorHeaders } from "@/lib/api/visitor";

/*
 * Passes what visitors send (forms, job applications, resumes) to Spring from this server. There is no Origin header
 * then, so it does not depend on CORS_ALLOWED_ORIGINS, unlike the addresses that the "/api" rewrite in next.config.ts
 * passes on. The visitor's address goes along, so the API's limits count people and not this server.
 */

export function publicProblem(status: number, title: string, detail: string, type: string): NextResponse {
  return NextResponse.json({ title, detail, status, type: `https://triviumsports.example/problems/${type}` }, { status });
}

/** @returns the API's answer, or null when it cannot be reached */
export async function sendToApi(request: NextRequest, path: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(`${resolveSpringBase()}${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), ...visitorHeaders(visitorAddress(request.headers)) },
      cache: "no-store",
    });
  } catch (error) {
    // Without the query string, which can hold an upload signature.
    console.error(`${path.split("?")[0]}: the API cannot be reached`, error instanceof Error ? error.message : error);
    return null;
  }
}

export function unreachable(): NextResponse {
  return publicProblem(503, "Service Unavailable", "We could not send that just now. Please try again in a minute.", "service-unavailable");
}

/** @param options.signedIn pass the session on, for addresses that treat signed-in people differently */
export async function forwardPublicPost(
  request: NextRequest,
  path: string,
  options: { signedIn?: boolean } = {},
): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return publicProblem(400, "Bad Request", "Request body must be valid JSON.", "bad-request");
  }
  const access = options.signedIn ? request.cookies.get(ACCESS_COOKIE)?.value : undefined;
  const upstream = await sendToApi(request, path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!upstream) {
    return unreachable();
  }
  const payload: unknown = await upstream.json().catch(() => null);
  const location = upstream.headers.get("Location");
  return NextResponse.json(payload, { status: upstream.status, headers: location ? { Location: location } : {} });
}
