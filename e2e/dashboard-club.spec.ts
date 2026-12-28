import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { fixtureFile, readFixture, type DashboardFixture } from "./dashboard-fixture";
import { signIn, signOut } from "./helpers";

/**
 * A club administrator's day, on the local dashboard test server (docs/runbooks.md, "Dashboard browser tests"). Start
 * the server again first: the first tests expect untouched data.
 */
const API = `${process.env.API_BASE_URL ?? "http://127.0.0.1:18080"}/api/v1`;
const HOURS = "/dashboard/club/timesheets";
const PHONE = { width: 360, height: 780 };

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

async function api(request: APIRequestContext, email: string, password: string) {
  const login = await request.post(`${API}/auth/login`, { data: { email, password } });
  const token = ((await login.json()) as { accessToken: string }).accessToken;
  return async <T>(method: string, path: string, data?: unknown): Promise<T> => {
    const response = await request.fetch(`${API}${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
    expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBe(true);
    return (await response.json()) as T;
  };
}

const attention = (page: Page) => page.getByRole("region", { name: "Needs your attention" });
const entries = (page: Page) => page.getByRole("list", { name: "Hours", exact: true }).locator("> li");

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe("club", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ mode: "serial", timeout: 45_000 });
  let seed: DashboardFixture;

  test.beforeAll(() => {
    seed = readFixture();
  });
  test.beforeEach(async ({ page }) => {
    await signIn(page, seed.clubAdmin, seed.password);
  });

  test("home lists the work of every club, and the menu keeps the chosen club", async ({ page }) => {
    const south = attention(page).getByRole("listitem").filter({ hasText: seed.southClub });
    await expect(south).toContainText("2 entries to approve");
    await expect(south).toContainText("5 h");
    const north = attention(page).getByRole("listitem").filter({ hasText: seed.northClub });
    await expect(north.filter({ hasText: "1 entry to approve" })).toBeVisible();
    await expect(north.filter({ hasText: "$2,400.00" })).toContainText("To pay");

    await page.getByRole("navigation", { name: "Choose club" }).getByRole("link", { name: seed.southClub }).click();
    // South can already be the club shown first, so wait for the address and not only the heading.
    await expect(page).toHaveURL(new RegExp(`org=${seed.southClubId}`));
    await expect(page.getByRole("heading", { level: 1, name: seed.southClub })).toBeVisible();
    for (const [name, title] of [["Hours", "Hours"], ["Venues", "Venues"], ["Invoices", "Invoices"]]) {
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`org=${seed.southClubId}`));
      await expect(page.getByRole("navigation", { name: "Choose club" }).locator("[aria-current]")).toHaveText(seed.southClub);
    }
  });

  test("approving several entries says exactly what is approved", async ({ page }) => {
    await page.goto(`${HOURS}?org=${seed.southClubId}&status=SUBMITTED`);
    await page.getByLabel(/^Select all without flags/).check();
    await page.getByRole("button", { name: "Approve selected (2)" }).click();
    const dialog = page.getByRole("dialog", { name: "Approve 2 entries?" });
    await expect(dialog).toContainText("This approves 2 entries, 5 h in total, from 1 coach.");
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(entries(page)).toHaveCount(2);
    await page.getByRole("button", { name: "Approve selected (2)" }).click();
    await dialog.getByRole("button", { name: "Approve 2" }).click();
    await expect(page.getByText("2 approved.")).toBeVisible();
    await expect(page.getByText("No hours match these filters")).toBeVisible();
  });

  test("Trivium's question is on home and is answered on the hours page", async ({ page, request }) => {
    const ops = await api(request, seed.ops, seed.password);
    await ops("POST", `/ops/timesheets/${seed.submittedTimesheetId}/send-back`, {
      reason: "There is no shift for these hours. Was the coach asked to come in?",
      category: "NO_SHIFT",
    });
    await page.goto("/dashboard/club");
    await attention(page).getByRole("link", { name: "Answer now" }).click();
    await expect(page).toHaveURL(/status=NEEDS_REPLY/);
    await expect(entries(page)).toContainText("Needs your reply");
    await expect(entries(page)).toContainText("Was the coach asked to come in?");
    await page.getByLabel(/^Your answer/).fill("Yes, for an extra junior clinic.");
    await page.getByRole("button", { name: "Answer and resubmit" }).click();
    await expect(page.getByText("Answer sent to Trivium.")).toBeVisible();
    await page.goto(`${HOURS}?org=${seed.northClubId}`);
    const entry = entries(page).filter({ hasText: "You answered, waiting for Trivium" });
    await expect(entry).toHaveCount(1);
    await expect(entry.getByRole("button", { name: "Approve" })).toHaveCount(0);
  });

  test("a flagged entry is read before it is approved, and can be sent back", async ({ page, request }) => {
    const coach = await api(request, seed.coach, seed.password);
    const venues = await coach<{ placementId: string; organizationId: string; locationId: string }[]>("GET", "/me/locations");
    const venue = venues.find((item) => item.placementId === seed.placementId);
    const { id } = await coach<{ id: string }>("POST", "/me/timesheets", {
      organizationId: venue?.organizationId,
      placementId: seed.placementId,
      locationId: venue?.locationId,
      startedAtLocal: `${daysAgo(5)}T07:15:00`,
      endedAtLocal: `${daysAgo(5)}T08:15:00`,
      breakMinutes: 0,
    });
    await coach("POST", `/me/timesheets/${id}/submit`, {});
    await page.setViewportSize(PHONE);
    await page.goto(`${HOURS}?org=${seed.northClubId}&status=SUBMITTED`);
    const entry = entries(page).filter({ hasText: "7:15 AM" });
    await expect(entry.getByRole("button", { name: "Approve" })).toBeDisabled();
    await entry.getByLabel("I have checked the flags on this entry").check();
    await expect(entry.getByRole("button", { name: "Approve" })).toBeEnabled();
    await noSidewaysScroll(page);
    await entry.getByRole("button", { name: "Send back" }).click();
    await entry.getByLabel("What is the question about?").selectOption("WRONG_TIME");
    await entry.getByLabel(/^Your question/).fill("Did you start at 7:15 or at 7:45?");
    await entry.getByRole("button", { name: "Confirm send back" }).click();
    await expect(page.getByText(/^Sent back to Casey Coach/)).toBeVisible();
    await page.goto(`${HOURS}?org=${seed.northClubId}&status=REJECTED`);
    await expect(entry).toContainText("Sent back to the coach");
  });

  test("an invoice shows the hours behind it", async ({ page }) => {
    await page.goto(`/dashboard/club/invoices?org=${seed.northClubId}`);
    await page.getByRole("link", { name: /^Invoice / }).first().click();
    await expect(page).toHaveURL(new RegExp(`/invoices/${seed.clubInvoiceId}`));
    const table = page.getByRole("region", { name: "Hours on this invoice" }).getByRole("table");
    await expect(table.getByRole("row").nth(1)).toContainText("Casey Coach");
    await expect(table.getByRole("row").last()).toContainText("$2,400.00");
    await expect(page.getByRole("button", { name: /^Pay \$2,400\.00 online/ })).toBeVisible();
    // A club reads what it is charged, never what the coach is paid.
    await expect(page.locator("#main")).not.toContainText("$80.00");
    await page.setViewportSize(PHONE);
    await noSidewaysScroll(page);
  });

  test("a billing account sees its club's invoice and not another club's", async ({ page, request }) => {
    const finance = await api(request, seed.finance, seed.password);
    const other = await finance<{ id: string }>("POST", `/organizations/${seed.southClubId}/invoices/from-approved-hours`, {});
    await signOut(page);
    await signIn(page, seed.clubBilling, seed.password);
    await page.goto(`/dashboard/club/invoices/${seed.clubInvoiceId}`);
    await expect(page.getByRole("region", { name: "Payment" })).toContainText("$2,400.00");
    // Billing accounts may not read the hours themselves.
    await expect(page.locator("#main")).not.toContainText("Casey Coach");
    await page.goto(`/dashboard/club/invoices/${other.id}`);
    await expect(page.getByText("Could not load this invoice.")).toBeVisible();
    await expect(page.locator("#main")).not.toContainText("$");
  });

  test("assigning a shift: a refused one keeps what was typed", async ({ page }) => {
    await page.goto(`/dashboard/club/shifts?org=${seed.northClubId}`);
    await page.getByText("Assign a shift").click();
    await page.getByRole("combobox", { name: "Coach" }).selectOption({ index: 1 });
    const day = daysAgo(-20);
    await page.getByLabel(/^Starts/).fill(`${day}T10:00`);
    await page.getByLabel(/^Ends/).fill(`${day}T09:00`);
    await page.getByLabel("Court (optional)").fill("Court 7");
    await page.getByRole("button", { name: "Assign shift" }).click();
    await expect(page.getByText("The end has to be after the start.")).toBeVisible();
    await expect(page.getByLabel(/^Ends/)).toBeFocused();
    await expect(page.getByLabel("Court (optional)")).toHaveValue("Court 7");
    await page.getByLabel(/^Ends/).fill(`${day}T11:30`);
    await page.getByRole("button", { name: "Assign shift" }).click();
    await expect(page.getByText(/^Shift assigned to Casey Coach/)).toBeVisible();
    await expect(page.locator("#main li").filter({ hasText: "Court 7" })).toContainText(/10:00 AM – 11:30 AM C[SD]T/);
  });

  test("a venue is added, and switching it off asks first", async ({ page }) => {
    const name = `Back Court ${Date.now()}`;
    await page.goto(`/dashboard/club/venues?org=${seed.northClubId}`);
    await page.getByText("Add a venue").click();
    await page.getByLabel("Venue name").fill(name);
    await page.getByRole("button", { name: "Add venue" }).click();
    await expect(page.getByText(`${name} added.`)).toBeVisible();
    await page.getByRole("button", { name: `Deactivate: ${name}` }).click();
    const dialog = page.getByRole("dialog", { name: "Deactivate this venue?" });
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(page.getByRole("button", { name: `Deactivate: ${name}` })).toBeVisible();
    await page.getByRole("button", { name: `Deactivate: ${name}` }).click();
    await dialog.getByRole("button", { name: "Deactivate" }).click();
    await expect(page.locator("#main li").filter({ hasText: name })).toContainText("Inactive");
  });

  test("work authorization shows only what the coach shares", async ({ page }) => {
    await page.goto(`/dashboard/club/compliance?org=${seed.northClubId}`);
    await page.getByRole("navigation", { name: "Coaches" }).getByRole("link").first().click();
    const shared = page.getByRole("region", { name: /^Casey Coach/ });
    await expect(shared).toContainText("Authorized to work now");
    await expect(shared).toContainText("OPT (work after study)");
    await expect(shared).toContainText("Expires in 45 days");
    // Not "no date added": clubs are never told anything about the passport.
    await expect(shared.getByText("Passport", { exact: true })).toHaveCount(0);
  });
});
