import { NextResponse } from "next/server";
import type { AuthSessionBody } from "@/lib/api/types";
import {
  ACCESS_COOKIE,
  MFA_COOKIE,
  REFRESH_COOKIE,
  accessCookieOptions,
  cookieSecureFromUrl,
  mfaCookieOptions,
  refreshCookieOptions,
} from "@/lib/auth/cookies";

/** Headers that pass the browser IP on: Spring limits failed sign-ins per address, and without them
 *  every visitor would share this server's address. */
export function clientIpHeaders(request: { headers: Pick<Headers, "get"> }): Record<string, string> {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "";
  return clientIp ? { "X-Forwarded-For": clientIp, "X-Real-IP": clientIp } : {};
}

/** Signs the browser in. Tokens go into httpOnly cookies only, never into the body. */
export function signedInResponse(session: AuthSessionBody, request: Request): NextResponse {
  const secure = cookieSecureFromUrl(request.url);
  const ttl = Number.isFinite(session.expiresIn) ? session.expiresIn : 900;
  const response = NextResponse.json({ role: session.role, publicId: session.publicId, expiresIn: ttl });
  response.cookies.set(ACCESS_COOKIE, session.accessToken, accessCookieOptions(ttl, secure));
  response.cookies.set(REFRESH_COOKIE, session.refreshToken, refreshCookieOptions(secure));
  response.cookies.set(MFA_COOKIE, "", mfaCookieOptions(0, secure));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
