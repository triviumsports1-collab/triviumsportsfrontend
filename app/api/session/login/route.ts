import { NextResponse } from "next/server";
import { isRecord, parseProblem } from "@/lib/api/problem";
import type { AuthSessionBody } from "@/lib/api/types";
import { MFA_COOKIE, cookieSecureFromUrl, mfaCookieOptions } from "@/lib/auth/cookies";
import { clientIpHeaders, signedInResponse } from "@/lib/auth/session-response";
import { resolveSpringBase } from "@/lib/api/spring-base";

export async function POST(request: Request) {
  const body = (await request.json()) as { email?: string; password?: string };
  // Call Spring directly via HTTPS. This Route Handler must remain (it is the only
  // place where httpOnly cookies can be set on the triviumsports.com domain).
  // The next.config.ts rewrite for /api/:path* handles all OTHER API traffic from
  // the browser; this handler wins over that rewrite for /api/session/login only.
  const response = await fetch(`${resolveSpringBase()}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
    body: JSON.stringify({ email: body.email, password: body.password }),
    cache: "no-store",
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return NextResponse.json(parseProblem(payload) ?? { detail: "Sign-in failed", status: response.status }, {
      status: response.status,
    });
  }
  if (isRecord(payload) && payload.mfaRequired === true && typeof payload.challengeToken === "string") {
    // The password was right but a code is still needed: keep the proof in an httpOnly cookie.
    const result = NextResponse.json({ codeRequired: true });
    const ttl = typeof payload.expiresIn === "number" ? payload.expiresIn : 300;
    result.cookies.set(MFA_COOKIE, payload.challengeToken, mfaCookieOptions(ttl, cookieSecureFromUrl(request.url)));
    result.headers.set("Cache-Control", "no-store");
    return result;
  }
  return signedInResponse(payload as AuthSessionBody, request);
}
