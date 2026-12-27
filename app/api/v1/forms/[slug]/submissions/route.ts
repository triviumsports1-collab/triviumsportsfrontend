/**
 * Sends a public form (coach, club, player, contact) to Spring from this server. There is no Origin header then, so it
 * does not depend on CORS_ALLOWED_ORIGINS, unlike the addresses that the "/api" rewrite in next.config.ts passes on.
 * Spring checks the answers and stores them encrypted.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveSpringBase } from "@/lib/api/spring-base";
import { visitorAddress, visitorHeaders } from "@/lib/api/visitor";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Parse the request body; return 400 on malformed JSON.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        title: "Bad Request",
        detail: "Request body must be valid JSON.",
        status: 400,
        type: "https://triviumsports.example/problems/bad-request",
      },
      { status: 400 },
    );
  }

  // Forward the submission to Spring server-to-server.
  // No Origin header is included, so CORS is never triggered on the Spring side.
  // Pass the browser IP so Spring can rate-limit the real client, not this host.
  let upstream: Response;
  try {
    upstream = await fetch(
      `${resolveSpringBase()}/api/v1/forms/${encodeURIComponent(slug)}/submissions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...visitorHeaders(visitorAddress(request.headers)),
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
  } catch (err) {
    console.error("Form submission: the API cannot be reached", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        title: "Service Unavailable",
        detail: "We could not send that just now. Please try again in a minute.",
        status: 503,
        type: "https://triviumsports.example/problems/service-unavailable",
      },
      { status: 503 },
    );
  }

  const payload: unknown = await upstream.json().catch(() => null);

  const response = NextResponse.json(payload, { status: upstream.status });

  // Pass through the Location header on 201 Created so callers can optionally
  // follow the resource URL (even though the public intake form does not use it).
  const location = upstream.headers.get("Location");
  if (location) {
    response.headers.set("Location", location);
  }

  return response;
}
