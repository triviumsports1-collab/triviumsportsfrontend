import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { jobsBoardPublic, site } from "@/lib/site";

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
        ? ["/dashboard", "/login", "/register", "/api", "/jobs/*/apply"]
        : ["/dashboard", "/login", "/register", "/api", "/jobs"],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
