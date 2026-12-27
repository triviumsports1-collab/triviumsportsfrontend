import { readFileSync } from "node:fs";

/**
 * Accounts and records written by the API's DashboardE2eServer (docs/runbooks.md, "Dashboard browser tests"). A local
 * test database only. Without E2E_DASHBOARD_FIXTURE the dashboard specs skip themselves.
 */
export const PERSONAS = [
  "coach",
  "clubAdmin",
  "clubBilling",
  "clubStaff",
  "ops",
  "admin",
  "platformAdmin",
  "finance",
  "superAdmin",
  "blogAuthor",
  "player",
] as const;
export type Persona = (typeof PERSONAS)[number];

type Records =
  | "password"
  | "financeSecond"
  | "superAdminSecond"
  | "waitingStaff"
  | "waitingCoach"
  | "northClub"
  | "northClubId"
  | "southClub"
  | "southClubId"
  | "clubInvoiceId"
  | "placementId"
  | "coachUserId"
  | "submittedTimesheetId"
  | "draftTimesheetId"
  | "jobId"
  | "leadId"
  | "unreadableLeadId"
  | "applicationId"
  | "payoutBatchId"
  | "closedPeriodId";
export type DashboardFixture = Record<Persona | Records, string>;

export const fixtureFile = process.env.E2E_DASHBOARD_FIXTURE;

export function readFixture(): DashboardFixture {
  return JSON.parse(readFileSync(String(fixtureFile), "utf8")) as DashboardFixture;
}

/** Every dashboard page, with a real record where the address needs one. */
export function allRoutes(seed: DashboardFixture): string[] {
  return [
    "",
    "/athlete",
    "/coach",
    "/coach/timesheets",
    "/coach/shifts",
    "/coach/pay",
    "/coach/compliance",
    "/club",
    "/club/coaches",
    "/club/compliance",
    "/club/hiring",
    "/club/invoices",
    `/club/invoices/${seed.clubInvoiceId}`,
    "/club/people",
    "/club/shifts",
    "/club/timesheets",
    "/club/venues",
    "/ops",
    "/ops/jobs",
    "/ops/jobs/new",
    "/ops/hiring",
    `/ops/hiring?applicationId=${seed.applicationId}`,
    "/ops/leads",
    `/ops/leads?leadId=${seed.leadId}`,
    "/ops/players",
    "/ops/compliance",
    "/ops/directory",
    "/ops/invitations",
    "/ops/pay",
    "/ops/placements",
    "/ops/placements/review",
    `/ops/placements/${seed.placementId}`,
    `/ops/clubs/${seed.northClubId}`,
    `/ops/coaches/${seed.coachUserId}/records`,
    "/ops/talent-pool",
    "/ops/time",
    "/finance",
    "/finance/remittance",
    "/finance/invoices",
    "/finance/payment-problems",
    "/finance/periods",
    `/finance/periods/${seed.closedPeriodId}`,
    "/finance/adjustments",
    "/finance/rates",
    "/finance/rate-cards",
    "/finance/approvals",
    "/finance/payouts",
    `/finance/payouts/${seed.payoutBatchId}`,
    "/admin",
    "/admin/forms",
    "/admin/forms?form=new",
    "/admin/staff",
    "/blog",
    "/blog/posts/new",
    "/blog/comments",
    "/blog/categories",
    "/blog/tags",
    "/blog/authors",
    "/blog/media",
    "/blog/gallery",
    "/blog/access",
    "/security",
  ].map((route) => `/dashboard${route}`);
}
