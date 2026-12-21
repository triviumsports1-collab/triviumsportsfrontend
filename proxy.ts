import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/cookies";
import { PROXY_HEADER, proxyKey } from "@/lib/api/visitor";
import { movedTo } from "@/lib/blog/moved";
import { jobsBoardPublic } from "@/lib/site";

function isDashboardPath(pathname: string) {
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
}

function isHeldJobsPath(pathname: string) {
  return pathname === "/jobs" || pathname.startsWith("/jobs/");
}

/** Live WordPress paths. 301 so crawlers drop the old URL in one hop, including the trailing slash. */
const legacyRedirects: Record<string, string> = {
  "/about-us": "/about",
  "/application": "/get-started",
  "/coaches-form": "/get-started?path=coach",
  "/employers-form": "/get-started?path=club",
  "/student-athletes": "/coaching-after-college",
  "/employers": "/clubs",
  "/faqs": "/faq",
};

function legacyDestination(pathname: string) {
  const bare = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return legacyRedirects[bare];
}

function plainPage(status: number, title: string, text: string) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex, nofollow"/><title>${title} | Trivium Sports</title></head><body style="font-family:Inter,sans-serif;background:#f7f6f2;color:#12261a;margin:0"><main style="max-width:32rem;margin:0 auto;padding:5rem 1rem;text-align:center"><h1 style="font-size:1.875rem">${title}</h1><p>${text}</p><p><a href="/">Home</a></p></main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

/**
 * Requests that next.config.ts rewrites to the API (password reset, invitations, two-step setup and the rest) carry
 * the website's proxy key, so the API believes the visitor address Vercel put in X-Forwarded-For (plan finding P4).
 * A key a browser sent itself is always dropped.
 */
function withProxyKey(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete(PROXY_HEADER);
  const key = proxyKey();
  if (key) {
    headers.set(PROXY_HEADER, key);
  }
  return NextResponse.next({ request: { headers } });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const destination = legacyDestination(pathname);
  if (destination) {
    return NextResponse.redirect(new URL(destination, request.nextUrl.origin), 301);
  }
  if (!jobsBoardPublic && isHeldJobsPath(pathname)) {
    return plainPage(404, "Page not found", "That court is empty. Return home or start an intake.");
  }
  // Pages cannot answer 301 or 410 themselves, so blog addresses that changed are handled here.
  if (process.env.BLOG_PUBLIC_ENABLED === "true" && pathname.startsWith("/blog/")) {
    const target = await movedTo(pathname);
    if (target === "gone") {
      return plainPage(410, "This page was removed", "It is no longer part of our blog.");
    }
    if (target) {
      return NextResponse.redirect(new URL(target, request.nextUrl.origin), 301);
    }
  }
  if (pathname.length > 1 && pathname.endsWith("/")) {
    const url = new URL(pathname.slice(0, -1), request.nextUrl.origin);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url, 308);
  }
  if (pathname.startsWith("/api/")) {
    return withProxyKey(request);
  }
  if (!isDashboardPath(pathname)) {
    return NextResponse.next();
  }
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (access || refresh) {
    return NextResponse.next();
  }
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
