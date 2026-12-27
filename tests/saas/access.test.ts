import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { MeFeatures, Membership } from "@/lib/api/types";
import { can, canInClub, canOpen, fallbackFor, areaOf, mainMenu, menuFor, PAGE_ROUTES, type Action, type Viewer } from "@/lib/auth/access";
import { activePage } from "@/lib/auth/active-page";
import { homeForRole, ROLES } from "@/lib/auth/roles";
import { ACCESS_MATRIX, type MatrixPersona } from "./access-matrix";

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

  it("offers only pages the person can open", () => {
    for (const name of everyone) {
      const viewer = PEOPLE[name];
      for (const item of [...mainMenu(viewer), ...menuFor(viewer, "finance"), ...menuFor(viewer, "blog")].flatMap((g) => g.items)) {
        if (item.href === "/dashboard/security") continue;
        expect(PAGE_ROUTES.some((page) => page === item.href && canOpen(viewer, page)), `${name} ${item.href}`).toBe(true);
      }
    }
  });

  it("hides pages whose feature is off", () => {
    const off: Viewer = { ...PEOPLE.clubAdmin, features: {} };
    expect(labels(PEOPLE.clubAdmin)).toEqual([
      "Home", "Shifts", "Venues", "Hours", "Coaches", "Work authorization", "People", "Hiring", "Invoices",
    ]);
    expect(labels(off)).not.toContain("People");
    expect(labels(off)).not.toContain("Coaches");
    expect(menuFor({ role: "TRIVIUM_FINANCE" }, "finance").flatMap((g) => g.items.map((i) => i.label))).toEqual([
      "Remittance", "Invoices",
    ]);
  });

  it("starts with the person's home", () => {
    for (const name of everyone.filter((person) => person !== "finance")) {
      expect(mainMenu(PEOPLE[name])[0].items[0].href).toBe(homeForRole(PEOPLE[name].role));
    }
  });

  it("marks one entry as current", () => {
    const hrefs = mainMenu(PEOPLE.ops).flatMap((group) => group.items.map((item) => item.href));
    expect(activePage(hrefs, "/dashboard/ops/placements/review")).toBe("/dashboard/ops/placements/review");
    expect(activePage(hrefs, "/dashboard/ops/placements/123")).toBe("/dashboard/ops/placements");
    expect(activePage(hrefs, "/dashboard/ops/clubs/123")).toBeNull();
    expect(activePage(hrefs, "/dashboard/ops/leads", "PLAYER")).toBe("/dashboard/ops/players");
    expect(activePage(hrefs, "/dashboard/ops/leads")).toBe("/dashboard/ops/leads");
    expect(activePage(["/dashboard/blog", "/dashboard/blog/tags"], "/dashboard/blog/posts/1")).toBe("/dashboard/blog");
    expect(activePage(["/dashboard/finance", "/dashboard/finance/rates"], "/dashboard/finance/rate-cards")).toBeNull();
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
