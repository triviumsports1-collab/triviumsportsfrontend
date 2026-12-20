import { NextResponse } from "next/server";
import type { AuthSessionBody } from "@/lib/api/types";
import { clientIpHeaders, signedInResponse } from "@/lib/auth/session-response";
import { clearSession, readAccessToken, readRefreshToken } from "@/lib/auth/session";
import { resolveSpringBase } from "@/lib/api/spring-base";

/**
 * Extends a session that is still open. One that already ran out is not revived, so a screen left
 * alone signs out. Spring swaps the refresh token on every call and treats a second use of an old one
 * as theft, so callers must take turns (see SessionKeeper).
 */
export async function POST(request: Request) {
  const refreshToken = await readRefreshToken();
  if (!refreshToken || !(await readAccessToken())) {
    return NextResponse.json({ detail: "Session ended", status: 401 }, { status: 401 });
  }
  const response = await fetch(`${resolveSpringBase()}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  }).catch(() => null);
  if (response?.status === 401) {
    await clearSession();
    return NextResponse.json({ detail: "Session ended", status: 401 }, { status: 401 });
  }
  if (!response?.ok) {
    return NextResponse.json({ detail: "Could not extend the session", status: 502 }, { status: 502 });
  }
  return signedInResponse((await response.json()) as AuthSessionBody, request);
}
