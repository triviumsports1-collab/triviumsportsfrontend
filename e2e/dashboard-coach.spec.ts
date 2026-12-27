import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { fixtureFile, readFixture, type DashboardFixture } from "./dashboard-fixture";
import { signIn } from "./helpers";

/** A coach's working day, on the local dashboard test server (docs/runbooks.md, "Dashboard browser tests"). */
const API = `${process.env.API_BASE_URL ?? "http://127.0.0.1:18080"}/api/v1`;
const HOURS = "/dashboard/coach/timesheets";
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

const myHours = (page: Page) => page.getByRole("region", { name: "Your hours" });

test.describe("coach", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ mode: "serial", timeout: 45_000 });
  let seed: DashboardFixture;

  test.beforeAll(() => {
    seed = readFixture();
  });
  test.beforeEach(async ({ page }) => {
    await signIn(page, seed.coach, seed.password);
  });

  test("home says what to do next and leads there", async ({ page }) => {
    const attention = page.getByRole("region", { name: "Needs your attention" });
    await expect(attention.getByText("1 draft not submitted")).toBeVisible();
    await expect(attention.getByText("Work permit card (EAD)")).toBeVisible();
    await expect(attention.getByText("Expires in 45 days")).toBeVisible();
    // Three shifts were set, all in the future.
    await expect(page.getByRole("link", { name: /Upcoming shifts/ })).toContainText("3");
    await expect(page.getByRole("region", { name: "Next shifts" }).getByRole("listitem").first()).toContainText(/C[SD]T.*Center Court/);
    await attention.getByRole("link", { name: "Review and submit" }).click();
    await expect(page).toHaveURL(/timesheets\?view=drafts/);
    await expect(myHours(page).locator("#my-hours ~ ul > li")).toHaveCount(1);
  });

  test("clock in and out on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(HOURS);
    const card = page.getByRole("region", { name: "Clock" });
    // A clock left by an earlier run on the same server counts too: the API refuses to end one within its first half minute.
    const clockIn = card.getByRole("button", { name: "Clock in" });
    await expect(clockIn.or(card.getByRole("button", { name: "Clock out" }))).toBeVisible();
    if (await clockIn.isVisible()) await clockIn.click();
    await expect(card.getByText(/^Clocked in at Center Court since/)).toBeVisible();
    await page.goto("/dashboard/coach");
    await expect(page.getByText("You are clocked in")).toBeVisible();
    await page.getByRole("region", { name: "Needs your attention" }).getByRole("link", { name: "Clock out" }).click();
    await card.getByRole("button", { name: "Clock out" }).click();
    await expect(card.getByRole("alert").or(card.getByText(/^Clocked out/))).toBeVisible();
  });

  test("hours typed by hand: a refused entry keeps what was typed, a good one is saved", async ({ page }) => {
    await page.goto(HOURS);
    await page.getByText("Add hours by hand").click();
    const day = daysAgo(1);
    await page.getByLabel("Date", { exact: true }).fill(day);
    await page.getByLabel("Start time").fill("16:00");
    await page.getByLabel("End time").fill("15:00");
    await page.getByLabel("Notes (optional)").last().fill("Junior clinic");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("The end time must be after the start time")).toBeVisible();
    // Nothing the coach typed is lost.
    await expect(page.getByLabel("Start time")).toHaveValue("16:00");
    await page.getByLabel("End time").fill("17:30");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Saved as a draft.")).toBeVisible();
    await page.goto(`${HOURS}?view=drafts`);
    const entry = myHours(page).getByRole("listitem").filter({ hasText: "4:00 PM" });
    await entry.getByRole("button", { name: /^Submit/ }).click();
    await expect(page.getByText("Submitted. Your club reviews it next.")).toBeVisible();
    await page.goto(`${HOURS}?view=review`);
    await expect(entry).toContainText("Waiting for the club");
  });

  test("withdrawing asks first", async ({ page }) => {
    await page.goto(`${HOURS}?view=review`);
    const entry = myHours(page).getByRole("listitem").filter({ hasText: "4:00 PM" });
    await entry.getByRole("button", { name: /^Withdraw/ }).click();
    const dialog = page.getByRole("dialog", { name: "Withdraw this entry?" });
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(entry).toContainText("Waiting for the club");
    await entry.getByRole("button", { name: /^Withdraw/ }).click();
    await dialog.getByRole("button", { name: "Withdraw", exact: true }).click();
    await expect(page.getByText("Entry withdrawn.")).toBeVisible();
    await page.goto(HOURS);
    await expect(entry).toContainText("Withdrawn");
  });

  test("a club's question is asked on home and answered on the hours page", async ({ page, request }) => {
    const club = await api(request, seed.clubAdmin, seed.password);
    await club("POST", `/timesheets/${seed.submittedTimesheetId}/reject`, {
      reason: "Was the last half hour part of the clinic?",
      category: "WRONG_TIME",
    });
    await page.goto("/dashboard/coach");
    await page.getByRole("link", { name: "Answer now" }).click();
    const question = page.getByRole("region", { name: /^Needs your reply/ });
    await expect(question).toContainText("Was the last half hour part of the clinic?");
    await question.getByLabel(/^Your answer/).fill("Yes, the clinic ran until 11:30.");
    await question.getByRole("button", { name: "Answer and resubmit" }).click();
    await expect(page.getByText("Answer sent. Your club reviews the entry again.")).toBeVisible();
    await expect(question).toHaveCount(0);
  });

  test("a long list has pages that keep the filter", async ({ page, request }) => {
    const coach = await api(request, seed.coach, seed.password);
    const venues = await coach<{ placementId: string; organizationId: string; locationId: string }[]>("GET", "/me/locations");
    const venue = venues.find((item) => item.placementId === seed.placementId);
    for (let day = 4; day < 29; day += 1) {
      await coach("POST", "/me/timesheets", {
        organizationId: venue?.organizationId,
        placementId: seed.placementId,
        locationId: venue?.locationId,
        startedAtLocal: `${daysAgo(day)}T13:00:00`,
        endedAtLocal: `${daysAgo(day)}T14:00:00`,
        breakMinutes: 0,
      });
    }
    await page.goto(`${HOURS}?view=drafts`);
    await expect(myHours(page).getByText(/^1–25 of 2\d$/)).toBeVisible();
    await myHours(page).getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL(/view=drafts&page=2/);
    await expect(myHours(page).getByText(/^26–2\d of 2\d$/)).toBeVisible();
  });

  test("shifts and pay", async ({ page }) => {
    await page.goto("/dashboard/coach/shifts");
    await page.getByRole("link", { name: /^Past/ }).click();
    await expect(page).toHaveURL(/view=past/);
    await expect(page.getByText("No past shifts")).toBeVisible();

    await page.goto("/dashboard/coach/pay");
    await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("$");
    await expect(page.getByRole("region", { name: "Payments" })).toContainText("On its way");
    const all = await page.getByRole("region", { name: "Total", exact: true }).innerText();
    await page.getByRole("navigation", { name: "Pay periods" }).getByRole("link").nth(1).click();
    await expect(page).toHaveURL(/period=/);
    await expect(page.getByRole("region", { name: "Total", exact: true })).not.toHaveText(all);
    // Coaches never read what a club is charged: $120.00 an hour in the test data.
    await expect(page.locator("#main")).not.toContainText(/bill|margin|markup|\$120\.00\/h/i);
  });

  test("saving work authorization keeps what the form does not show", async ({ page, request }) => {
    const coach = await api(request, seed.coach, seed.password);
    type Snapshot = Record<string, unknown> & { petitionStage: string | null; passportExpiresOn: string | null };
    const before = await coach<Snapshot>("GET", "/me/visa-snapshot");
    await coach("PUT", "/me/visa-snapshot", { ...before, petitionStage: "Filed", disclaimerAccepted: true });
    await page.goto("/dashboard/coach/compliance");
    await page.getByLabel("Passport expires").fill("2031-05-01");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Work authorization saved.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Expiry dates" })).toContainText("May 1, 2031");
    const after = await coach<Snapshot>("GET", "/me/visa-snapshot");
    // Every save accepts the notice again, so only that time moves.
    const { disclaimerAcceptedAt, ...kept } = before;
    expect(disclaimerAcceptedAt).toBeTruthy();
    expect(after).toMatchObject({ ...kept, petitionStage: "Filed", passportExpiresOn: "2031-05-01" });
  });
});
