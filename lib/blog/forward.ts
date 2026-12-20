import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { resolveSpringBase } from "@/lib/api/spring-base";
import { blogOpen } from "@/lib/blog/public";

const LIMIT = 16_384;

function problem(status: number, title: string, detail: string) {
  return NextResponse.json({ title, detail, status }, { status, headers: { "Content-Type": "application/problem+json" } });
}

/**
 * Sends a reader's POST on to Spring. Its address must have no [brackets]: the "/api/:path*" rewrite in next.config.ts
 * comes before dynamic routes, so a dynamic handler would never run.
 *
 * Sends it from this server, like the form route in app/api/v1/forms: no Origin header, so
 * CORS never applies, and the reader's address goes along so the API's limits count people, not this server.
 */
export function notFound(): NextResponse {
  return problem(404, "Not Found", "This page does not exist.");
}

/** @param body the JSON to send; the request's own body when left out */
export async function forwardPost(request: NextRequest, path: string, body?: unknown): Promise<NextResponse> {
  if (!blogOpen) {
    return notFound();
  }
  const text = body === undefined ? await request.text() : JSON.stringify(body);
  if (text.length > LIMIT) {
    return problem(413, "Too large", "That is too long to send.");
  }
  const forwarded = request.headers.get("x-forwarded-for");
  const clientIp = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "";
  let upstream: Response;
  try {
    upstream = await fetch(`${resolveSpringBase()}/api/v1${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp, "X-Real-IP": clientIp } : {}),
      },
      body: text,
      cache: "no-store",
    });
  } catch {
    return problem(503, "Service Unavailable", "We could not send that just now. Please try again in a minute.");
  }
  if (upstream.status === 202 || upstream.status === 204) {
    return new NextResponse(null, { status: upstream.status });
  }
  const payload: unknown = await upstream.json().catch(() => null);
  return NextResponse.json(payload, { status: upstream.status });
}
