import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { MeFeatures, Membership } from "@/lib/api/types";
import {
  areaOf,
  can,
  canInClub,
  canOpen,
  detailPages,
  fallbackFor,
  mainMenu,
  PAGE_ROUTES,
  type Action,
  type Viewer,
} from "@/lib/auth/access";
import { ROLES } from "@/lib/auth/roles";
import { findTrail } from "@/lib/auth/trail";
import { commandsOf } from "@/lib/saas/commands";
import { ACCESS_MATRIX, MENUS, type MatrixPersona } from "./access-matrix";

const ON: MeFeatures = {
  payLedger: true,
  payPayouts: true,
  invitations: true,
  placementWorkflow: true,
  rateCards: true,
  paymentsOnline: true,
  paymentsManual: true,
};
const BLOG_ADMIN: MeFeatures = { blogWrite: true, blogEdit: true, blogModerate: true, blogAdmin: true };

const member = (overrides: Partial<Membership>): Membership => ({
  organizationId: "north",
  organizationName: "North Courts",
  slug: "north",
  memberRole: "CLUB_STAFF",
  verificationStatus: "VERIFIED",
  manage: false,
  billing: false,
  ...overrides,
});

const PEOPLE: Record<MatrixPersona, Viewer> = {
  coach: { role: "COACH", features: ON },
  clubAdmin: {
    role: "CLUB_DIRECTOR",
    features: ON,
    memberships: [member({ memberRole: "CLUB_ADMIN", manage: true, billing: true })],
  },
  clubBilling: { role: "CLUB_BILLING", features: ON, memberships: [member({ billing: true })] },
  clubStaff: { role: "CLUB_DIRECTOR", features: ON, memberships: [member({})] },
  ops: { role: "TRIVIUM_OPS", features: ON },
  admin: { role: "ADMIN", features: { ...ON, ...BLOG_ADMIN } },
  platformAdmin: { role: "PLATFORM_ADMIN", features: { ...ON, ...BLOG_ADMIN } },
  finance: { role: "TRIVIUM_FINANCE", features: ON },
  superAdmin: { role: "SUPER_ADMIN", features: { ...ON, ...BLOG_ADMIN } },
  blogAuthor: { role: "TRIVIUM_OPS", features: { ...ON, blogWrite: true } },
  player: { role: "ATHLETE", features: ON },
};
const everyone = Object.keys(PEOPLE) as MatrixPersona[];

describe("page access", () => {
  it.each(everyone)("%s opens exactly the pages in the agreed table", (name) => {
    const open = PAGE_ROUTES.filter((page) => canOpen(PEOPLE[name], page)).map((page) => page.slice("/dashboard".length));
    expect([...open].sort()).toEqual([...ACCESS_MATRIX[name]].sort());
  });

  it("sends people who may not open a page to one they can, for every role and page", () => {
    const bare = ROLES.map((role): Viewer => ({ role }));
    for (const viewer of [...Object.values(PEOPLE), ...bare]) {
      for (const page of PAGE_ROUTES) {
        const target = fallbackFor(viewer, areaOf(page));
        expect(PAGE_ROUTES.some((known) => known === target && canOpen(viewer, known)), `${viewer.role} ${page}`).toBe(true);
      }
    }
  });

  it("keeps blog people inside the blog", () => {
    const moderator: Viewer = { role: "TRIVIUM_OPS", features: { blogModerate: true } };
    expect(fallbackFor(moderator, "blog")).toBe("/dashboard/blog/comments");
    expect(fallbackFor(PEOPLE.blogAuthor, "blog")).toBe("/dashboard/blog");
    expect(fallbackFor(PEOPLE.coach, "blog")).toBe("/dashboard/coach");
  });
});

describe("actions", () => {
  const who = (action: Action) => everyone.filter((name) => can(PEOPLE[name], action));

  it("keeps money with finance", () => {
    for (const action of ["rates.manage", "adjustments.decide", "billing.manage", "payroll.manage"] as const) {
      expect(who(action), action).toEqual(["finance", "superAdmin"]);
    }
  });

  it("keeps placements and hours decisions apart", () => {
    expect(who("placements.change")).toEqual(["ops", "platformAdmin", "superAdmin", "blogAuthor"]);
    expect(who("hours.decide")).toEqual(["ops", "admin", "superAdmin", "blogAuthor"]);
    expect(who("adjustments.propose")).toEqual(["ops", "admin", "finance", "superAdmin", "blogAuthor"]);
  });

  it("lets only the club's own accounts pay and reply, by what they may do there", () => {
    expect(who("invoices.pay")).toEqual(["clubAdmin", "clubBilling"]);
    expect(who("hours.reply")).toEqual(["clubAdmin"]);
    expect(who("clubPeople.manage")).toEqual(["clubAdmin", "ops", "admin", "platformAdmin", "superAdmin", "blogAuthor"]);
  });

  it("keeps staff accounts and forms with the super admin", () => {
    expect(who("staff.manage")).toEqual(["superAdmin"]);
    expect(who("forms.edit")).toEqual(["superAdmin"]);
  });

  it("leaves coaches their own hours and nothing else", () => {
    expect(who("hours.log")).toEqual(["coach"]);
    expect(who("authorization.edit")).toEqual(["coach"]);
  });

  it("checks rights per club, not across clubs", () => {
    const viewer: Viewer = {
      role: "EMPLOYER",
      memberships: [member({}), member({ organizationId: "south", memberRole: "CLUB_ADMIN", manage: true, billing: true })],
    };
    expect(can(viewer, "shifts.assign")).toBe(true);
    expect(canInClub(viewer, "south", "manage")).toBe(true);
    expect(canInClub(viewer, "north", "manage")).toBe(false);
    expect(canInClub(viewer, "south", "admin")).toBe(true);
    expect(canInClub({ role: "EMPLOYER" }, "south", "billing")).toBe(false);
  });
});

describe("menus", () => {
  const labels = (viewer: Viewer) => mainMenu(viewer).flatMap((group) => group.items.map((item) => item.label));

  it.each(everyone)("%s sees exactly the agreed menu, and can open all of it", (name) => {
    expect(labels(PEOPLE[name])).toEqual(MENUS[name]);
    for (const { href } of mainMenu(PEOPLE[name]).flatMap((group) => group.items)) {
      expect(PAGE_ROUTES.some((page) => page === href && canOpen(PEOPLE[name], page)), href).toBe(true);
    }
  });

  it("hides pages whose feature is off", () => {
    expect(labels({ ...PEOPLE.clubAdmin, features: {} })).toEqual([
      "Home", "Shifts", "Venues", "Hours", "Work authorization", "Hiring", "Invoices",
    ]);
    expect(labels({ role: "TRIVIUM_FINANCE" })).toEqual(["Home", "Invoices", "Remittance history"]);
  });

  it("names each group once", () => {
    for (const name of everyone) {
      const groups = mainMenu(PEOPLE[name]).flatMap((group) => group.label ?? []);
      expect(new Set(groups).size, name).toBe(groups.length);
    }
  });

  it("loads the two pages that ask for a location in full", () => {
    const full = [PEOPLE.coach, PEOPLE.clubAdmin].flatMap((viewer) =>
      mainMenu(viewer).flatMap((group) => group.items.filter((item) => item.fullLoad).map((item) => item.href)),
    );
    expect(full).toEqual(["/dashboard/coach/timesheets", "/dashboard/club/venues"]);
  });
});

describe("breadcrumbs", () => {
  const trail = (name: MatrixPersona, pathname: string, audience: string | null = null) =>
    findTrail(mainMenu(PEOPLE[name]), detailPages(PEOPLE[name]), pathname, audience);
  const words = (name: MatrixPersona, pathname: string) => trail(name, pathname).crumbs.map((crumb) => crumb.label);

  it("marks one menu entry, also for pages behind it", () => {
    expect(trail("ops", "/dashboard/ops/placements/review").current).toBe("/dashboard/ops/placements/review");
    expect(trail("ops", "/dashboard/ops/placements/123").current).toBe("/dashboard/ops/placements");
    expect(trail("ops", "/dashboard/ops/clubs/123").current).toBe("/dashboard/ops/directory");
    expect(trail("ops", "/dashboard/ops/leads", "PLAYER").current).toBe("/dashboard/ops/players");
    expect(trail("ops", "/dashboard/ops/leads").current).toBe("/dashboard/ops/leads");
    expect(trail("blogAuthor", "/dashboard/blog/posts/new").crumbs.at(-1)).toEqual({ label: "New post" });
  });

  it("names the way back", () => {
    expect(words("finance", "/dashboard/finance/payouts/123")).toEqual(["Coach pay", "Payouts", "Payout batch"]);
    expect(words("coach", "/dashboard/coach")).toEqual(["Home"]);
    expect(words("coach", "/dashboard/security")).toEqual(["Security"]);
  });

  it("covers every page a person can open", () => {
    for (const name of everyone) {
      for (const page of PAGE_ROUTES.filter((route) => canOpen(PEOPLE[name], route) && route !== "/dashboard/admin")) {
        expect(trail(name, page.replace(/\[\w+\]/g, "123")).current, `${name} ${page}`).not.toBeNull();
      }
    }
  });
});

/** Hidden is not secure: the source itself must show a guard on every page and every server action. */
describe("guards in the source", () => {
  const root = process.cwd();
  const files = (dir: string): string[] =>
    readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
    );
  const source = (file: string) => readFileSync(path.join(root, file), "utf8");
  const dashboard = files("app/dashboard");

  it("every page guards its own address, and every address in the table exists", () => {
    const own = ["/dashboard", "/dashboard/security"];
    const pages = dashboard
      .filter((file) => file.endsWith("/page.tsx"))
      .map((file) => ({ file, route: file.slice("app".length, -"/page.tsx".length) }));
    for (const { file, route } of pages) {
      expect(source(file), file).toContain(own.includes(route) ? "await requireMe()" : `await requirePage("${route}")`);
    }
    expect(pages.map((page) => page.route).filter((route) => !own.includes(route)).sort()).toEqual([...PAGE_ROUTES].sort());
  });

  it("every page names its browser tab", () => {
    for (const file of dashboard.filter((name) => name.endsWith("/page.tsx") && name !== "app/dashboard/page.tsx")) {
      expect(source(file), file).toContain("export const metadata = ");
    }
  });

  it("every server action goes through a named permission", () => {
    const actions = [...files("lib"), ...dashboard, ...files("components")].filter(
      (file) => /\.tsx?$/.test(file) && /^\s*["']use server["']/m.test(source(file)),
    );
    // Password reset, email confirmation and accepting an invitation work without an account.
    const signedOut = ["lib/auth/account-actions.ts"];
    expect(actions.length).toBeGreaterThan(8);
    for (const file of actions.filter((name) => !signedOut.includes(name))) {
      const code = source(file);
      expect(code, file).not.toContain("springFetch");
      for (const action of code.split(/^export async function /m).slice(1)) {
        expect(action, `${file}: ${action.slice(0, 40)}`).toMatch(/"[a-zA-Z]+\.[a-zA-Z]+"/);
      }
    }
  });

  it("downloads are guarded too", () => {
    const downloads = [...dashboard, ...files("app/api/ops")].filter((file) => file.endsWith("/route.ts"));
    expect(downloads.length).toBeGreaterThan(2);
    for (const file of downloads) expect(source(file), file).toMatch(/requirePage\(|actionFetch\(/);
  });

  it("no page or component compares roles itself", () => {
    for (const file of [...files("app"), ...files("components")].filter((name) => /\.tsx?$/.test(name))) {
      expect(source(file), file).not.toMatch(/me\.role\s*[!=]==|\.includes\(me\.role\)/);
    }
  });
});

describe("page search", () => {
  it.each(everyone)("%s finds only pages they may open", (name) => {
    const viewer = PEOPLE[name];
    const found = commandsOf(mainMenu(viewer), detailPages(viewer), false).map((command) => command.href);
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found).size).toBe(found.length);
    const open = PAGE_ROUTES.filter((route) => canOpen(viewer, route)) as string[];
    expect(found.filter((href) => !open.includes(href))).toEqual([]);
  });
});
