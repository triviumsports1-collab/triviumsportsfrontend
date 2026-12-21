/*
 * The visitor's address, passed on to the API so its limits count people and not this server (plan finding P4).
 * Vercel overwrites X-Forwarded-For on the way in, so the first entry is the visitor. The API believes it only when the
 * request also carries PROXY_SHARED_SECRET as X-Trivium-Proxy, which only this website knows. Server code only:
 * the secret has no NEXT_PUBLIC_ prefix, so it never reaches a browser.
 */

export const PROXY_HEADER = "X-Trivium-Proxy";

export function proxyKey(): string {
  return process.env.PROXY_SHARED_SECRET?.trim() ?? "";
}

/** The visitor's address as Vercel reported it, or "" when there is none (local runs). */
export function visitorAddress(headers: Pick<Headers, "get">): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "";
}

/** Headers for a call from this server to the API on a visitor's behalf. */
export function visitorHeaders(address: string): Record<string, string> {
  const key = proxyKey();
  return {
    ...(address ? { "X-Forwarded-For": address, "X-Real-IP": address } : {}),
    ...(key ? { [PROXY_HEADER]: key } : {}),
  };
}
