import type { NextConfig } from "next";

// Resolved at server startup — mirrors the logic in lib/api/spring-base.ts so
// that next.config rewrites and Route Handler fetch calls always agree on the
// same Spring base URL.
const springBase: string =
  process.env.API_BASE_URL?.trim() ??
  (process.env.NODE_ENV === "production"
    ? "https://api.triviumsports.com"
    : "http://127.0.0.1:8080");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  });
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The development log would otherwise print action arguments, which include passwords and link secrets.
  logging: { serverFunctions: false },
  trailingSlash: false,
  skipTrailingSlashRedirect: true,
  compress: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?<previewHost>.*\\.vercel\\.app)" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // Pages for someone with an account or a link: never in search results. app/robots.ts leaves them open so that
      // search engines can read this.
      {
        source: "/:page(dashboard|login|kiosk|forgot-password|reset-password|verify-email|invite)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // The guide that offers the files should be found, not the files themselves.
      { source: "/downloads/:file", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      // Coach time: one location reading at clock in/out (coach hours) and setting a venue position (club venues).
      // Later rules override earlier ones with the same key, so geolocation stays blocked everywhere else.
      ...["/dashboard/coach/timesheets", "/dashboard/club/venues"].map((source) => ({
        source,
        headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" }],
      })),
      // The invitation page holds a one-time secret in its address: never pass the page address on, and never cache it.
      {
        source: "/invite",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/signin", destination: "/login", permanent: false },
      { source: "/sign-in", destination: "/login", permanent: false },
      // There is no open sign-up: people enquire, then they are invited.
      { source: "/register", destination: "/get-started", permanent: false },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [],
      // Pictures from the media library. Their address stays the same wherever the files are kept.
      afterFiles: [{ source: "/media/:file", destination: `${springBase}/api/v1/media/files/:file` }],
      // Every /api address without a route of its own under app/api goes to Spring. This has to be a fallback: rewrites
      // in the other two lists run before routes with a variable part, such as app/api/v1/forms/[slug]/submissions.
      fallback: [{ source: "/api/:path*", destination: `${springBase}/api/:path*` }],
    };
  },
};

export default nextConfig;
