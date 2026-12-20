import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { jobsBoardPublic, site } from "@/lib/site";

/** Pages that only make sense to someone with an account or a link. */
const PRIVATE = ["/dashboard", "/login", "/register", "/api", "/kiosk", "/forgot-password", "/reset-password", "/verify-email", "/invite"];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host") ?? "";
  if (host.endsWith(".vercel.app")) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }
  return {
    rules: {
      userAgent: "*",
      // "/organizations" removed: no such route exists (SEO strategy §1.2).
      // While the board is held, all of /jobs is disallowed. Once jobsBoardPublic flips,
      // only the apply forms are blocked (strategy task 19); listings and role pages crawl.
      allow: "/",
      disallow: jobsBoardPublic
        ? [...PRIVATE, "/jobs/*/apply"]
        : [...PRIVATE, "/jobs"],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
