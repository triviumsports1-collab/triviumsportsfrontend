import { expect, test, type Page } from "@playwright/test";
import { fixtureFile, readFixture, type DashboardFixture } from "./dashboard-fixture";
import { signIn, signOut } from "./helpers";

/**
 * A finance day with two people, on the local dashboard test server (docs/runbooks.md, "Dashboard browser tests").
 * Start the server again first: the tests expect untouched data.
 */
const attention = (page: Page) => page.getByRole("region", { name: "Needs your attention" });
const dialog = (page: Page) => page.getByRole("dialog");
const said = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
const invoices = (page: Page) => page.getByRole("list", { name: "Club invoices" });

test.describe("finance", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ mode: "serial", timeout: 90_000 });
  let seed: DashboardFixture;

  test.beforeAll(() => {
    seed = readFixture();
  });

  test("home says what finance can do now and leads there", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await expect(page).toHaveURL(/\/dashboard\/finance$/);
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    await expect(attention(page).getByText(/pay periods? to lock/)).toBeVisible();
    await expect(attention(page).getByText(/clubs? (is|are) ready to invoice/)).toBeVisible();
    await attention(page).getByRole("link", { name: "Record payments" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /^Payout/ })).toBeVisible();

    await page.goto("/dashboard/finance/remittance");
    await expect(page.getByRole("heading", { level: 1, name: "Remittance history" })).toBeVisible();
  });

  test("an invoice says what it covers before it is issued, and then who issued it", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/invoices");
    const issue = page.getByRole("button", { name: `Issue invoice: ${seed.southClub}` });
    await issue.click();
    await expect(dialog(page).getByText("An issued invoice is never edited")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Go back" }).click();
    await expect(issue).toBeFocused();
    await issue.click();
    await dialog(page).getByRole("button", { name: "Issue invoice" }).click();
    await expect(said(page, `Invoice sent to ${seed.southClub}.`)).toBeVisible();
    await expect(issue).toHaveCount(0);

    await page.getByRole("searchbox", { name: "Search" }).fill(seed.southClub);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=South/);
    const invoice = invoices(page).locator("> li");
    await expect(invoice).toHaveCount(1);
    await invoice.getByText("History").click();
    await expect(invoice.getByText("Issued", { exact: true }).last()).toBeVisible();
    await expect(invoice.getByText(/· you$/).first()).toBeVisible();
  });

  test("a credit needs a second person, who sees who asked", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/invoices?q=${encodeURIComponent(seed.northClub)}`);
    await invoices(page).getByRole("button", { name: /^Credit this invoice/ }).click();
    await dialog(page).getByLabel(/^Amount/).fill("nothing");
    await dialog(page).getByLabel("Reason").fill("Two lessons were rained off");
    await dialog(page).getByRole("button", { name: "Ask for approval" }).click();
    await expect(dialog(page).getByLabel(/^Amount/)).toBeFocused();
    await dialog(page).getByLabel(/^Amount/).fill("25.00");
    await dialog(page).getByRole("button", { name: "Ask for approval" }).click();
    await expect(said(page, "Credit asked for.")).toBeVisible();
    await expect(page.getByText("You asked for this credit, so another finance person has to approve it.")).toBeVisible();
    await expect(page.getByRole("button", { name: `Approve $25.00: ${seed.northClub}` })).toHaveCount(0);
    await page.goto("/dashboard/finance");
    await expect(page.getByRole("region", { name: "Waiting for another finance person" }).getByText("1 credit you asked for")).toBeVisible();
    await signOut(page);

    await signIn(page, seed.financeSecond, seed.password);
    await expect(attention(page).getByText(/^\d+ credits? to decide/)).toBeVisible();
    await page.goto(`/dashboard/finance/invoices?q=${encodeURIComponent(seed.northClub)}`);
    await expect(page.getByText(`by ${seed.finance}`).first()).toBeVisible();
    await page.getByRole("button", { name: `Approve $25.00: ${seed.northClub}` }).click();
    await expect(dialog(page).getByText("Two lessons were rained off")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Approve credit" }).click();
    await expect(said(page, "Credit approved.")).toBeVisible();
    await expect(invoices(page).getByText("$25.00 credited")).toBeVisible();
  });

  test("a period is locked and paid out by two people, and the steps say who", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/periods/${seed.closedPeriodId}`);
    const now = page.getByRole("list", { name: "Where this pay period is" }).locator("[aria-current=step]");
    await expect(now).toContainText("Locked by finance");
    await page.getByRole("button", { name: /^Lock period/ }).click();
    const lock = dialog(page).getByRole("button", { name: "Lock period" });
    await expect(lock).toBeDisabled();
    await dialog(page).getByLabel("Type LOCK to continue").fill("LOCK");
    await lock.click();
    await expect(now).toContainText("Coaches paid");
    await page.getByRole("button", { name: /^Calculate USD batch/ }).click();
    await expect(page).toHaveURL(/\/finance\/payouts\/[0-9a-f-]{36}$/);
    const batch = page.url();
    const step = page.getByRole("list", { name: "Where this batch is" }).locator("[aria-current=step]");
    await expect(step).toContainText("Waiting for someone else");
    await expect(page.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
    await signOut(page);

    await signIn(page, seed.financeSecond, seed.password);
    await page.goto(batch);
    await expect(page.getByRole("list", { name: "Where this batch is" }).getByText(`by ${seed.finance}`)).toBeVisible();
    await page.getByRole("button", { name: /^Approve/ }).click();
    const approve = dialog(page).getByRole("button", { name: "Approve batch" });
    await expect(approve).toBeDisabled();
    await dialog(page).getByLabel("Type APPROVE to continue").fill("APPROVE");
    await approve.click();
    await expect(step).toContainText("Coaches paid");

    await page.getByRole("button", { name: /^Record payment/ }).click();
    await dialog(page).getByLabel("How was it paid?").selectOption("BANK_TRANSFER");
    await dialog(page).getByLabel("Payment reference").fill(`WIRE ${Date.now()}`);
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(said(page, "Payment recorded.")).toBeVisible();
    await expect(step).toHaveCount(0);
    await page.goto(`/dashboard/finance/periods/${seed.closedPeriodId}`);
    await expect(page.getByRole("heading", { level: 1, name: /^Pay period/ })).toBeVisible();
    await expect(now).toHaveCount(0);
  });

  test("rates are found by club, and a wrong one is explained next to the field", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/rates");
    await page.getByRole("searchbox", { name: "Search" }).fill(seed.southClub);
    await page.getByRole("button", { name: "Search" }).click();
    const change = page.getByRole("button", { name: /^(Change|Add) rate/ });
    await expect(change).toHaveCount(1);
    await change.click();
    await dialog(page).getByLabel("Effective from").fill("2030-01-07");
    await dialog(page).getByLabel("Coach pay per hour").fill("90");
    await dialog(page).getByLabel("Club rate per hour").fill("80");
    await dialog(page).getByLabel("Reason").fill("Season review");
    await dialog(page).getByRole("button", { name: /^(Ask for approval|Save rate)$/ }).click();
    await expect(dialog(page).getByLabel("Club rate per hour")).toHaveAccessibleDescription("The club rate must be at least the coach rate");
    await expect(dialog(page).getByLabel("Reason")).toHaveValue("Season review");
  });
});
