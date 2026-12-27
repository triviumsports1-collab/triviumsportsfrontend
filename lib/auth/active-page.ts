const LEADS = "/dashboard/ops/leads";
const PLAYERS = "/dashboard/ops/players";
const BLOG_POSTS = "/dashboard/blog/posts";

/**
 * The menu entry to mark as current: the longest one the address starts with, so a page never marks two entries.
 */
export function activePage(hrefs: readonly string[], pathname: string, audience: string | null = null): string | null {
  // Players are the leads page with a filter; the players address only redirects there.
  if (pathname === LEADS && audience === "PLAYER") return hrefs.includes(PLAYERS) ? PLAYERS : null;
  if (pathname.startsWith(BLOG_POSTS)) return hrefs.includes("/dashboard/blog") ? "/dashboard/blog" : null;
  let best: string | null = null;
  for (const href of hrefs) {
    // "/dashboard/ops" is a home page, not the parent of every ops page.
    const home = href.split("/").length === 3;
    const matches = pathname === href || (!home && pathname.startsWith(`${href}/`));
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}
