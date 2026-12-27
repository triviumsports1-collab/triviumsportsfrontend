import type { Me, MeFeatures, Membership } from "@/lib/api/types";
import { ROLES, homeForRole, type Role } from "@/lib/auth/roles";

/**
 * Who may open which dashboard page and use which tool. Menus, page guards, server actions and buttons all read this
 * file; nothing else in the dashboard compares roles. It mirrors the API's own rules and never replaces them: the API
 * checks every call again.
 */

const CLUB: readonly Role[] = ["EMPLOYER", "CLUB_DIRECTOR", "CLUB_BILLING"];
/** Club accounts that can run a club. Billing accounts cannot, whatever their place in the club. */
const CLUB_RUNNERS: readonly Role[] = ["EMPLOYER", "CLUB_DIRECTOR"];
const OPS: readonly Role[] = ["TRIVIUM_OPS", "ADMIN", "PLATFORM_ADMIN", "SUPER_ADMIN"];
const FINANCE: readonly Role[] = ["TRIVIUM_FINANCE", "SUPER_ADMIN"];
/** PLATFORM_ADMIN manages the platform but does not decide hours. */
const HOURS_DECIDERS: readonly Role[] = ["TRIVIUM_OPS", "ADMIN", "SUPER_ADMIN"];
/** Mirrors the API's PlacementRoles.PLACE. The legacy ADMIN role stays out (placement plan, P4). */
const PLACERS: readonly Role[] = ["TRIVIUM_OPS", "PLATFORM_ADMIN", "SUPER_ADMIN"];
const SUPER: readonly Role[] = ["SUPER_ADMIN"];

export type Viewer = Pick<Me, "role" | "features" | "memberships">;

/** Running a club, seeing its invoices, or administering it. The API sends the first two in `/me`. */
type ClubNeed = "manage" | "billing" | "admin";

type Rule = {
  roles: readonly Role[];
  /** For club accounts only: what they must be allowed to do in at least one of their clubs. */
  club?: ClubNeed;
  /** The person needs this right from `/me` (blog roles are given per account, not per role). */
  right?: "blogWrite" | "blogEdit" | "blogModerate" | "blogAdmin";
};

const RUN_CLUB: Rule = { roles: [...CLUB_RUNNERS, ...OPS], club: "manage" };

const ACTIONS = {
  "hours.log": { roles: ["COACH"] },
  "authorization.edit": { roles: ["COACH"] },

  "hours.review": RUN_CLUB,
  "hours.reply": { roles: CLUB_RUNNERS, club: "manage" },
  "shifts.assign": RUN_CLUB,
  "venues.edit": RUN_CLUB,
  "clubCoaches.search": RUN_CLUB,
  "hiring.review": RUN_CLUB,
  "clubPeople.manage": RUN_CLUB,
  "invoices.create": { roles: [...CLUB, ...OPS, "TRIVIUM_FINANCE"], club: "billing" },
  "invoices.pay": { roles: CLUB, club: "billing" },

  "hours.decide": { roles: HOURS_DECIDERS },
  "placements.change": { roles: PLACERS },
  "jobs.edit": { roles: OPS },
  "leads.manage": { roles: OPS },
  "hiring.export": { roles: OPS },
  "clubs.manage": { roles: OPS },
  "people.invite": { roles: OPS },
  "coaches.search": { roles: [...OPS, "TRIVIUM_FINANCE"] },

  "rates.quote": { roles: [...PLACERS, "TRIVIUM_FINANCE"] },
  "rates.manage": { roles: FINANCE },
  "adjustments.propose": { roles: [...HOURS_DECIDERS, "TRIVIUM_FINANCE"] },
  "adjustments.decide": { roles: FINANCE },
  "billing.manage": { roles: FINANCE },
  "payroll.manage": { roles: FINANCE },

  "forms.edit": { roles: SUPER },
  "staff.manage": { roles: SUPER },

  "blog.write": { roles: ROLES, right: "blogWrite" },
  "blog.edit": { roles: ROLES, right: "blogEdit" },
  "blog.moderate": { roles: ROLES, right: "blogModerate" },
  "blog.admin": { roles: ROLES, right: "blogAdmin" },

  /** Two-step sign-in for one's own account. */
  "account.secure": { roles: ROLES },
} as const satisfies Record<string, Rule>;

export type Action = keyof typeof ACTIONS;

export type Area = "coach" | "club" | "athlete" | "ops" | "finance" | "admin" | "blog";

type Page = Rule & {
  area: Area;
  /** Its name in the menu. Pages without one are reached from another page. */
  menu?: string;
  /** Heading it sits under in the menu. */
  group?: string;
  /** Shown in the menu only while one of these features is on. The page itself explains when it is off. */
  feature?: readonly (keyof MeFeatures)[];
};

/** Every page under /dashboard except the index and /dashboard/security, which any signed-in person may open. */
const PAGES = {
  "/dashboard/athlete": { area: "athlete", roles: ["ATHLETE", "CANDIDATE"], menu: "Home" },

  "/dashboard/coach": { area: "coach", roles: ["COACH"], menu: "Home" },
  "/dashboard/coach/timesheets": { area: "coach", roles: ["COACH"], menu: "Hours" },
  "/dashboard/coach/shifts": { area: "coach", roles: ["COACH"], menu: "Shifts" },
  "/dashboard/coach/pay": { area: "coach", roles: ["COACH"], menu: "Pay" },
  "/dashboard/coach/compliance": { area: "coach", roles: ["COACH"], menu: "Work authorization" },

  "/dashboard/club": { area: "club", roles: CLUB, menu: "Home" },
  "/dashboard/club/shifts": { area: "club", roles: CLUB, menu: "Shifts", group: "Schedule" },
  "/dashboard/club/venues": { area: "club", roles: CLUB, menu: "Venues", group: "Schedule" },
  "/dashboard/club/timesheets": { area: "club", roles: CLUB_RUNNERS, club: "manage", menu: "Hours" },
  "/dashboard/club/coaches": { area: "club", roles: CLUB, menu: "Coaches", group: "Team", feature: ["placementWorkflow"] },
  "/dashboard/club/compliance": { area: "club", roles: CLUB, club: "admin", menu: "Work authorization", group: "Team" },
  "/dashboard/club/people": {
    area: "club",
    roles: CLUB_RUNNERS,
    club: "manage",
    menu: "People",
    group: "Team",
    feature: ["invitations"],
  },
  "/dashboard/club/hiring": { area: "club", roles: CLUB_RUNNERS, club: "manage", menu: "Hiring" },
  "/dashboard/club/invoices": { area: "club", roles: CLUB, club: "billing", menu: "Invoices", group: "Billing" },
  "/dashboard/club/invoices/test-checkout": { area: "club", roles: CLUB, club: "billing" },

  "/dashboard/ops": { area: "ops", roles: OPS, menu: "Home" },
  "/dashboard/ops/time": { area: "ops", roles: HOURS_DECIDERS, menu: "Hours review", group: "Daily work" },
  "/dashboard/ops/placements/review": {
    area: "ops",
    roles: OPS,
    menu: "Placement review",
    group: "Daily work",
    feature: ["placementWorkflow"],
  },
  "/dashboard/ops/pay": { area: "ops", roles: HOURS_DECIDERS, menu: "Pay corrections", group: "Daily work" },
  "/dashboard/ops/placements": { area: "ops", roles: OPS, menu: "Placements", group: "Placements" },
  "/dashboard/ops/placements/[id]": { area: "ops", roles: PLACERS },
  "/dashboard/ops/talent-pool": {
    area: "ops",
    roles: PLACERS,
    menu: "Talent pool",
    group: "Placements",
    feature: ["placementWorkflow"],
  },
  "/dashboard/ops/hiring": { area: "ops", roles: OPS, menu: "Pipeline", group: "Hiring" },
  "/dashboard/ops/jobs": { area: "ops", roles: OPS, menu: "Jobs", group: "Hiring" },
  "/dashboard/ops/jobs/new": { area: "ops", roles: OPS },
  "/dashboard/ops/leads": { area: "ops", roles: OPS, menu: "Leads", group: "Hiring" },
  "/dashboard/ops/players": { area: "ops", roles: OPS, menu: "Players", group: "Hiring" },
  "/dashboard/ops/directory": { area: "ops", roles: OPS, menu: "Coaches and clubs", group: "Directory" },
  "/dashboard/ops/clubs/[id]": { area: "ops", roles: OPS },
  "/dashboard/ops/coaches/[id]/records": { area: "ops", roles: PLACERS },
  "/dashboard/ops/invitations": {
    area: "ops",
    roles: OPS,
    menu: "Invitations",
    group: "Directory",
    feature: ["invitations"],
  },
  "/dashboard/ops/compliance": { area: "ops", roles: OPS, menu: "Work authorization", group: "Directory" },

  "/dashboard/finance": { area: "finance", roles: FINANCE, menu: "Remittance" },
  "/dashboard/finance/approvals": {
    area: "finance",
    roles: FINANCE,
    menu: "Rate approvals",
    group: "Approvals",
    feature: ["rateCards"],
  },
  "/dashboard/finance/invoices": { area: "finance", roles: FINANCE, menu: "Invoices", group: "Billing" },
  "/dashboard/finance/payment-problems": {
    area: "finance",
    roles: FINANCE,
    menu: "Payment problems",
    group: "Billing",
    feature: ["paymentsOnline", "paymentsManual"],
  },
  "/dashboard/finance/periods": {
    area: "finance",
    roles: FINANCE,
    menu: "Pay periods",
    group: "Coach pay",
    feature: ["payLedger"],
  },
  "/dashboard/finance/periods/[periodId]": { area: "finance", roles: FINANCE },
  "/dashboard/finance/adjustments": {
    area: "finance",
    roles: FINANCE,
    menu: "Adjustments",
    group: "Coach pay",
    feature: ["payLedger"],
  },
  "/dashboard/finance/payouts": {
    area: "finance",
    roles: FINANCE,
    menu: "Payouts",
    group: "Coach pay",
    feature: ["payPayouts"],
  },
  "/dashboard/finance/payouts/[batchId]": { area: "finance", roles: FINANCE },
  "/dashboard/finance/rates": {
    area: "finance",
    roles: FINANCE,
    menu: "Placement rates",
    group: "Rates",
    feature: ["payLedger"],
  },
  "/dashboard/finance/rate-cards": {
    area: "finance",
    roles: FINANCE,
    menu: "Rate cards",
    group: "Rates",
    feature: ["rateCards"],
  },

  "/dashboard/admin": { area: "admin", roles: SUPER },
  "/dashboard/admin/staff": { area: "admin", roles: SUPER, menu: "Staff", group: "Administration" },
  "/dashboard/admin/forms": { area: "admin", roles: SUPER, menu: "Forms", group: "Administration" },

  "/dashboard/blog": { area: "blog", roles: ROLES, right: "blogWrite", menu: "Posts" },
  "/dashboard/blog/posts/new": { area: "blog", roles: ROLES, right: "blogWrite" },
  "/dashboard/blog/posts/[id]": { area: "blog", roles: ROLES, right: "blogWrite" },
  "/dashboard/blog/posts/[id]/revisions": { area: "blog", roles: ROLES, right: "blogWrite" },
  "/dashboard/blog/comments": { area: "blog", roles: ROLES, right: "blogModerate", menu: "Comments" },
  "/dashboard/blog/categories": { area: "blog", roles: ROLES, right: "blogEdit", menu: "Categories" },
  "/dashboard/blog/tags": { area: "blog", roles: ROLES, right: "blogEdit", menu: "Tags" },
  "/dashboard/blog/authors": { area: "blog", roles: ROLES, right: "blogEdit", menu: "Authors" },
  "/dashboard/blog/media": { area: "blog", roles: ROLES, right: "blogWrite", menu: "Pictures" },
  "/dashboard/blog/gallery": { area: "blog", roles: ROLES, right: "blogAdmin", menu: "Gallery" },
  "/dashboard/blog/access": { area: "blog", roles: ROLES, right: "blogAdmin", menu: "Access" },
} as const satisfies Record<string, Page>;

export type PageRoute = keyof typeof PAGES;

export const PAGE_ROUTES = Object.keys(PAGES) as PageRoute[];

function meets(club: Membership, need: ClubNeed): boolean {
  return need === "admin" ? club.memberRole === "CLUB_ADMIN" : club[need];
}

function allows(rule: Rule, viewer: Viewer): boolean {
  if (!rule.roles.includes(viewer.role)) return false;
  if (rule.right && viewer.features?.[rule.right] !== true) return false;
  if (rule.club && CLUB.includes(viewer.role)) {
    const need = rule.club;
    return (viewer.memberships ?? []).some((club) => meets(club, need));
  }
  return true;
}

export function can(viewer: Viewer, action: Action): boolean {
  return allows(ACTIONS[action], viewer);
}

/** What the person may do in this one club, not just in one of their clubs. */
export function canInClub(viewer: Viewer, organizationId: string, need: ClubNeed): boolean {
  return (viewer.memberships ?? []).some((club) => club.organizationId === organizationId && meets(club, need));
}

export function canOpen(viewer: Viewer, page: PageRoute): boolean {
  return allows(PAGES[page], viewer);
}

/** The placement tools, for people who may place coaches while the workflow is switched on. */
export function canUsePlacementWorkflow(viewer: Viewer): boolean {
  return viewer.features?.placementWorkflow === true && can(viewer, "placements.change");
}

export function canEnter(viewer: Viewer, area: Area): boolean {
  return PAGE_ROUTES.some((page) => PAGES[page].area === area && canOpen(viewer, page));
}

/** Where to send someone who may not open a page: the nearest page they can use, else their own home. */
export function fallbackFor(viewer: Viewer, area: Area): string {
  if (area === "blog") {
    const first = PAGE_ROUTES.find((page) => PAGES[page].area === "blog" && canOpen(viewer, page));
    if (first) return first;
  }
  return homeForRole(viewer.role);
}

export function areaOf(page: PageRoute): Area {
  return PAGES[page].area;
}

export type MenuItem = { href: string; label: string };
export type MenuGroup = { label: string | null; items: MenuItem[] };

/** The pages of one area that this person can use now, grouped and in order. */
export function menuFor(viewer: Viewer, area: Area): MenuGroup[] {
  const groups: MenuGroup[] = [];
  for (const href of PAGE_ROUTES) {
    const page: Page = PAGES[href];
    if (page.area !== area || !page.menu || !canOpen(viewer, href)) continue;
    if (page.feature && !page.feature.some((name) => viewer.features?.[name] === true)) continue;
    const label = page.group ?? null;
    let group = groups.at(-1);
    if (!group || group.label !== label) {
      group = { label, items: [] };
      groups.push(group);
    }
    group.items.push({ href, label: page.menu });
  }
  return groups;
}

/**
 * The person's main menu: their own pages, then a way into the finance and blog sections, which have tabs of their own.
 * Security is listed for Trivium staff only, who need two-step sign-in.
 */
export function mainMenu(viewer: Viewer): MenuGroup[] {
  const groups = (["athlete", "coach", "club", "ops", "admin"] as const).flatMap((area) => menuFor(viewer, area));
  const more: MenuItem[] = [];
  if (canEnter(viewer, "finance")) more.push({ href: "/dashboard/finance", label: "Finance" });
  if (canEnter(viewer, "blog")) more.push({ href: fallbackFor(viewer, "blog"), label: "Blog" });
  if (canEnter(viewer, "ops") || canEnter(viewer, "finance")) more.push({ href: "/dashboard/security", label: "Security" });
  return more.length > 0 ? [...groups, { label: "More", items: more }] : groups;
}
