/**
 * Google Analytics 4: where it may run.
 *
 * Both settings are inlined into the client bundle at build time, so they are set only in Vercel Production.
 */

export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

const DEFAULT_HOSTS = "www.triviumsports.com";

/** Pages that are never measured, each with every page below it: staff pages, and pages opened with a secret link. */
export const UNMEASURED_PATHS = [
  "/login",
  "/dashboard",
  "/kiosk",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/invite",
  "/blog/preview",
  "/blog/unsubscribe",
] as const;

/** Exact host names only, so preview deployments and localhost never match. An empty setting means the live site. */
export function isMeasuredHost(hostname: string, allowed = process.env.NEXT_PUBLIC_GA_ALLOWED_HOSTS): boolean {
  return (allowed?.trim() || DEFAULT_HOSTS)
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
    .includes(hostname.toLowerCase());
}

/** Whole path segments, so a post at /blog/preview-of-the-season is still measured. */
export function isMeasuredPath(pathname: string): boolean {
  return !UNMEASURED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * The gtag.js snippet. Once loaded, gtag.js reports address changes by itself, also when our component is gone. It
 * reads `ga-disable-<id>` before every hit, so that switch looks at the address of that moment.
 */
export function gaInitScript(id: string): string {
  return `
    Object.defineProperty(window, ${JSON.stringify(`ga-disable-${id}`)}, {
      configurable: true,
      get: function () {
        var path = window.location.pathname;
        return ${JSON.stringify(UNMEASURED_PATHS)}.some(function (p) { return path === p || path.indexOf(p + "/") === 0; });
      }
    });
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', ${JSON.stringify(id)});
  `;
}
