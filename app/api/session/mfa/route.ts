import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { parseProblem } from "@/lib/api/problem";
import type { AuthSessionBody } from "@/lib/api/types";
import { MFA_COOKIE } from "@/lib/auth/cookies";
import { clientIpHeaders, signedInResponse } from "@/lib/auth/session-response";
import { resolveSpringBase } from "@/lib/api/spring-base";

/** Second sign-in step: the code, plus the proof of the password kept by /api/session/login. */
export async function POST(request: Request) {
  const body = (await request.json()) as { code?: string };
  const challengeToken = (await cookies()).get(MFA_COOKIE)?.value;
  if (!challengeToken) {
    return NextResponse.json({ detail: "Sign-in timed out", status: 401 }, { status: 401 });
  }
  const response = await fetch(`${resolveSpringBase()}/api/v1/auth/login/mfa`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
    body: JSON.stringify({ challengeToken, code: body.code }),
    cache: "no-store",
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return NextResponse.json(parseProblem(payload) ?? { detail: "Sign-in failed", status: response.status }, {
      status: response.status,
    });
  }
  return signedInResponse(payload as AuthSessionBody, request);
}
