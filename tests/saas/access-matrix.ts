/**
 * Who may open which dashboard page, written out by hand from the owner-approved plan
 * (docs/dashboard-redesign-plan.md) and the access recorded before the redesign. It does not import the permission
 * file on purpose: the unit test compares the two, and dashboard-access.spec.ts checks the running site against it.
 * Paths are below /dashboard.
 */
const OPS = [
  "/ops",
  "/ops/placements/review",
  "/ops/placements",
  "/ops/hiring",
  "/ops/jobs",
  "/ops/jobs/new",
  "/ops/leads",
  "/ops/players",
  "/ops/directory",
  "/ops/clubs/[id]",
  "/ops/invitations",
  "/ops/compliance",
];
const HOURS = ["/ops/time", "/ops/pay"];
const PLACING = ["/ops/placements/[id]", "/ops/coaches/[id]/records", "/ops/talent-pool"];
const FINANCE = [
  "/finance",
  "/finance/remittance",
  "/finance/approvals",
  "/finance/invoices",
  "/finance/payment-problems",
  "/finance/periods",
  "/finance/periods/[periodId]",
  "/finance/adjustments",
  "/finance/payouts",
  "/finance/payouts/[batchId]",
  "/finance/rates",
  "/finance/rate-cards",
];
const WRITING = ["/blog", "/blog/posts/new", "/blog/posts/[id]", "/blog/posts/[id]/revisions", "/blog/media"];
const WHOLE_BLOG = [
  ...WRITING,
  "/blog/comments",
  "/blog/categories",
  "/blog/tags",
  "/blog/authors",
  "/blog/gallery",
  "/blog/access",
];
const CLUB = ["/club", "/club/shifts", "/club/venues", "/club/coaches"];
const CLUB_BILLING = [...CLUB, "/club/invoices", "/club/invoices/[id]", "/club/invoices/test-checkout"];

/** The two shared pages, `/dashboard` and `/dashboard/security`, are open to everyone and left out. */
export const ACCESS_MATRIX = {
  coach: ["/coach", "/coach/timesheets", "/coach/shifts", "/coach/pay", "/coach/compliance"],
  clubAdmin: [...CLUB_BILLING, "/club/timesheets", "/club/hiring", "/club/people", "/club/compliance"],
  clubBilling: CLUB_BILLING,
  clubStaff: CLUB,
  ops: [...OPS, ...HOURS, ...PLACING],
  admin: [...OPS, ...HOURS, ...WHOLE_BLOG],
  platformAdmin: [...OPS, ...PLACING, ...WHOLE_BLOG],
  finance: FINANCE,
  superAdmin: [...OPS, ...HOURS, ...PLACING, ...FINANCE, "/admin", "/admin/staff", "/admin/forms", ...WHOLE_BLOG],
  /** An operations account that also writes for the blog. */
  blogAuthor: [...OPS, ...HOURS, ...PLACING, ...WRITING],
  player: ["/athlete"],
} as const satisfies Record<string, readonly string[]>;

export type MatrixPersona = keyof typeof ACCESS_MATRIX;

const OPS_HOME = ["Home"];
const PLACEMENT_REVIEW = ["Placement review"];
const HIRING_AND_DIRECTORY = [
  "Pipeline", "Jobs", "Leads", "Players", "Coaches and clubs", "Invitations", "Work authorization",
];
const OPS_MENU = [
  ...OPS_HOME, "Hours review", ...PLACEMENT_REVIEW, "Pay corrections", "Placements", "Talent pool", ...HIRING_AND_DIRECTORY,
];
const FINANCE_MENU = [
  "Home", "Rate approvals", "Invoices", "Payment problems", "Pay periods", "Adjustments", "Payouts", "Remittance history",
  "Placement rates", "Rate cards",
];
const BLOG_MENU = ["Posts", "Comments", "Categories", "Tags", "Authors", "Pictures", "Gallery", "Access"];

/** The words in each person's menu, in order, with every feature on. */
export const MENUS: Record<MatrixPersona, string[]> = {
  coach: ["Home", "Hours", "Shifts", "Pay", "Work authorization"],
  clubAdmin: ["Home", "Shifts", "Venues", "Hours", "Coaches", "Work authorization", "People", "Hiring", "Invoices"],
  clubBilling: ["Home", "Shifts", "Venues", "Coaches", "Invoices"],
  clubStaff: ["Home", "Shifts", "Venues", "Coaches"],
  ops: OPS_MENU,
  admin: [...OPS_MENU.filter((label) => label !== "Talent pool"), ...BLOG_MENU],
  platformAdmin: [
    ...OPS_HOME, ...PLACEMENT_REVIEW, "Placements", "Talent pool", ...HIRING_AND_DIRECTORY, ...BLOG_MENU,
  ],
  finance: FINANCE_MENU,
  /** Operations is their home, so finance's own home says which one it is. */
  superAdmin: [...OPS_MENU, "Finance home", ...FINANCE_MENU.slice(1), "Staff", "Forms", ...BLOG_MENU],
  blogAuthor: [...OPS_MENU, "Posts", "Pictures"],
  player: ["Home"],
};
