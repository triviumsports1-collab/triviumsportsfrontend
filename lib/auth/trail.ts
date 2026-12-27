import type { DetailPage, MenuGroup } from "@/lib/auth/access";

export type Crumb = { label: string; href?: string };
/** `current` is the menu entry to mark; the last crumb is the page itself. */
export type Trail = { current: string | null; crumbs: Crumb[] };

const LEADS = "/dashboard/ops/leads";
const PLAYERS = "/dashboard/ops/players";
const SECURITY = "/dashboard/security";

function fits(route: string, pathname: string): boolean {
  const wanted = route.split("/");
  const given = pathname.split("/");
  return wanted.length === given.length && wanted.every((part, i) => part === given[i] || (part.startsWith("[") && given[i] !== ""));
}

/** Where an address sits in the person's menu. Only pages they can use are in `menu` and `details`. */
export function findTrail(menu: MenuGroup[], details: DetailPage[], pathname: string, audience: string | null): Trail {
  if (pathname === SECURITY) return { current: null, crumbs: [{ label: "Security" }] };
  // Players are the leads page with a filter; the players address only redirects there.
  const address = pathname === LEADS && audience === "PLAYER" ? PLAYERS : pathname;
  const detail = menu.some((group) => group.items.some((item) => item.href === address))
    ? undefined
    : (details.find((page) => page.route === address) ?? details.find((page) => fits(page.route, address)));
  const href = detail?.parent ?? address;
  for (const group of menu) {
    const item = group.items.find((entry) => entry.href === href);
    if (!item) continue;
    const crumbs: Crumb[] = group.label && group.label !== item.label ? [{ label: group.label }] : [];
    crumbs.push(detail ? { label: item.label, href: item.href } : { label: item.label });
    if (detail) crumbs.push({ label: detail.label });
    return { current: item.href, crumbs };
  }
  return { current: null, crumbs: detail ? [{ label: detail.label }] : [] };
}
