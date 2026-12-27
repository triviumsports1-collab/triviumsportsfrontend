import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { signIn, signOut } from "./helpers";

/**
 * Two-way payments with the test provider. Needs the API started by PaymentsE2eServer (backend docs/runbooks.md,
 * "Payments") and the file it writes: E2E_PAYMENTS_FIXTURE=... npx playwright test payments
 */
const file = process.env.E2E_PAYMENTS_FIXTURE;
type Fixture = Record<
  "password" | "finance" | "second" | "club" | "coach" | "onlineClub" | "onlineClubId" | "offlineClub" | "offlineClubId" | "batchId" | "periodId",
  string
>;

test.describe("payments", () => {
  test.skip(!file, "Needs E2E_PAYMENTS_FIXTURE");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  let seed: Fixture;

  test.beforeAll(() => {
    seed = JSON.parse(readFileSync(String(file), "utf8")) as Fixture;
  });

  function row(page: Page, text: string): Locator {
    return page.getByRole("listitem").filter({ hasText: text }).first();
  }

  const dialog = (page: Page) => page.getByRole("dialog");
  const said = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

  async function noSidewaysScroll(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }

  test("a club pays online and the invoice shows as paid", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/invoices");
    for (const club of [seed.onlineClub, seed.offlineClub]) {
      await page.getByRole("button", { name: `Issue invoice: ${club}` }).click();
      await dialog(page).getByRole("button", { name: "Issue invoice" }).click();
      await expect(said(page, `Invoice sent to ${club}`)).toBeVisible();
    }
    await signOut(page);

    await page.setViewportSize({ width: 375, height: 800 });
    await signIn(page, seed.club, seed.password);
    await page.goto("/dashboard/club/invoices");
    await page.getByRole("link", { name: seed.onlineClub }).click();
    await expect(page.getByText("To pay", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Invoice approved hours" })).toHaveCount(0);
    await noSidewaysScroll(page);
    await page.getByRole("button", { name: /^Pay \$240\.00 online/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Test payment page" })).toBeVisible();
    await expect(page.getByText("$240.00")).toBeVisible();

    // Leaving without paying changes nothing; the same page can be used again.
    await page.getByRole("link", { name: "Back to invoices" }).click();
    await expect(page.getByText("To pay", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Pay \$240\.00 online/ }).click();
    await page.getByRole("button", { name: "Pay from a bank account" }).click();
    await expect(page.getByText("Payment on its way")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Pay/ })).toHaveCount(0);

    await page.goBack();
    await page.reload();
    await page.getByRole("button", { name: "Bank confirms the payment" }).click();
    await expect(page.getByText("Paid", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Pay/ })).toHaveCount(0);
  });

  test("a large check needs a second finance person, and a mistake can be voided", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/invoices");
    const invoice = page.getByRole("list", { name: "Club invoices" }).getByRole("listitem").filter({ hasText: seed.offlineClub }).first();
    await invoice.getByRole("button", { name: /^Record payment/ }).click();
    await page.getByLabel(/^Amount received/).fill("7000");
    await page.getByLabel("How was it paid?").selectOption("CHEQUE");
    await page.getByLabel("Payment reference").fill("4242 4242 4242 4242");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(dialog(page).getByText(/exactly \$7,200\.00/)).toBeVisible();
    await page.getByLabel(/^Amount received/).fill("7200.00");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(dialog(page).getByRole("alert")).toContainText("card number");
    await page.getByLabel("Payment reference").fill("CHK 1042");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(invoice.getByText("Waiting for a second person")).toBeVisible();
    await expect(invoice.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
    await signOut(page);

    await signIn(page, seed.second, seed.password);
    await page.goto("/dashboard/finance/invoices");
    await invoice.getByRole("button", { name: /^Approve \$7,200\.00/ }).click();
    await dialog(page).getByRole("button", { name: "Approve payment" }).click();
    await expect(said(page, "Approved. The invoice is paid.")).toBeVisible();
    await invoice.getByRole("button", { name: /^Void payment/ }).click();
    await page.getByLabel("Why was this payment wrong?").fill("Check belonged to another club");
    await dialog(page).getByRole("button", { name: "Void payment" }).click();
    await expect(invoice.getByText("Voided", { exact: true })).toBeVisible();
    await invoice.getByRole("button", { name: /^All payments/ }).click();
    await expect(invoice.getByText("ref CHK 1042").first()).toBeVisible();
    await page.goto("/dashboard/finance/payment-problems");
    await expect(page.getByRole("heading", { level: 1, name: "Payment problems" })).toBeVisible();
    await signOut(page);

    await signIn(page, seed.club, seed.password);
    await page.goto(`/dashboard/club/invoices?org=${seed.offlineClubId}`);
    await expect(page.getByText("recorded by mistake")).toBeVisible();
    await expect(page.getByText("Check belonged to another club")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Pay \$7,200\.00 online/ })).toBeVisible();
  });

  test("finance records how a coach was paid and the coach sees it", async ({ page }) => {
    // New each time: the API refuses a reference that an earlier, interrupted run left on another payout.
    const reference = `WIRE ${Date.now()}`;
    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/payouts/${seed.batchId}`);
    await page.getByRole("button", { name: /^Record payment/ }).click();
    await page.getByLabel("How was it paid?").selectOption("BANK_TRANSFER");
    await page.getByLabel("Payment reference").fill(reference);
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(`ref ${reference}`)).toBeVisible();
    await signOut(page);

    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/pay");
    await expect(page.getByText(`Bank transfer · ref ${reference}`)).toBeVisible();
    await signOut(page);

    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/payouts/${seed.batchId}`);
    await page.getByRole("button", { name: /^Recorded by mistake/ }).click();
    await page.getByLabel("What happened?").fill("Wrong coach picked");
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Recorded by mistake, still owed")).toBeVisible();
    await signOut(page);

    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/pay");
    await expect(page.getByText("Not sent yet, still owed to you")).toBeVisible();
  });

  test("a period is locked, calculated, approved by a second person and paid online", async ({ page }) => {
    const payOnline = page.getByRole("button", { name: /^Pay online \(test\)/ });
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/periods");
    const period = page.getByRole("row").filter({ has: page.locator(`a[href$="/finance/periods/${seed.periodId}"]`) });
    // The test's period is an old one. On a database with many periods it is on a later page.
    const next = page.getByRole("link", { name: "Next" });
    for (let turn = 2; (await period.count()) === 0 && (await next.count()) > 0; turn++) {
      await next.click();
      await expect(page).toHaveURL(new RegExp(`page=${turn}`));
      await page.waitForLoadState("networkidle");
    }
    await period.getByRole("button", { name: /^Lock period/ }).click();
    const lock = dialog(page).getByRole("button", { name: "Lock period" });
    await expect(lock).toBeDisabled();
    await dialog(page).getByLabel("Type LOCK to continue").fill("lock");
    await lock.click();
    await expect(period.getByRole("button", { name: /^Lock period/ })).toHaveCount(0);
    await period.locator(`a[href$="/finance/periods/${seed.periodId}"]`).click();
    await page.getByRole("button", { name: "Calculate USD batch ($60.00)" }).click();
    await expect(page).toHaveURL(/\/finance\/payouts\/[0-9a-f-]{36}$/);
    const batch = page.url();

    // Trivium would pay before the club does: a warning, not a block.
    await expect(page.getByRole("heading", { name: "Warning: clubs have not paid for $60.00 of this batch" })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 800 });
    await noSidewaysScroll(page);
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/batch.png`, fullPage: true });

    // Whoever calculated it can neither approve nor pay it yet, and is told why.
    await expect(page.getByText("another finance person has to approve it").first()).toBeVisible();
    await expect(page.getByText("Payment buttons appear next to each coach once it is approved.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
    await expect(payOnline).toHaveCount(0);
    await signOut(page);

    await signIn(page, seed.second, seed.password);
    await page.goto(batch);
    await expect(payOnline).toHaveCount(0);
    await page.getByRole("button", { name: /^Approve \$60\.00/ }).click();
    await dialog(page).getByLabel("Type APPROVE to continue").fill("APPROVE");
    await dialog(page).getByRole("button", { name: "Approve batch" }).click();
    await expect(page.getByText("Approved, ready to pay")).toBeVisible();
    await expect(page.getByText("Payment buttons appear next to each coach once it is approved.")).toHaveCount(0);
    await payOnline.click();
    await dialog(page).getByRole("button", { name: "Pay $60.00" }).click();
    await expect(payOnline).toHaveCount(0);
    await expect(page.getByRole("listitem").filter({ hasText: "$60.00" }).getByText("Paid", { exact: true })).toBeVisible();
    await signOut(page);

    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/pay");
    await expect(page.getByRole("listitem").filter({ hasText: "$60.00" }).filter({ hasText: "Paid" }).first()).toBeVisible();
  });

  test("a new rate needs a second finance person, and pay no club covers is flagged", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await signIn(page, seed.finance, seed.password);
    const rates = `/dashboard/finance/rates?q=${encodeURIComponent(seed.onlineClub)}`;
    await page.goto(rates);
    const placement = row(page, seed.onlineClub);
    await placement.getByRole("button", { name: /^Change rate/ }).click();
    const form = dialog(page);
    await form.getByLabel("Effective from").fill("2030-01-07");
    await form.getByLabel("Coach pay per hour").fill("100");
    await form.getByLabel("Club rate per hour").fill("120");
    await form.getByLabel("Reason").fill("Season review");
    await form.getByRole("button", { name: "Ask for approval" }).click();
    await expect(form.getByText(/at least \$125\.00 an hour/)).toBeVisible();
    await form.getByLabel("Club rate per hour").fill("130");
    await form.getByRole("button", { name: "Ask for approval" }).click();
    await expect(said(page, "Sent for approval")).toBeVisible();
    await expect(placement.getByText("From Jan 7, 2030")).toHaveCount(0);
    await noSidewaysScroll(page);
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/rates.png`, fullPage: true });
    await page.getByRole("link", { name: "Rates waiting for approval" }).click();
    const request = row(page, `at ${seed.onlineClub}`);
    await expect(request.getByText("another finance person decides it")).toBeVisible();
    await expect(request.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
    await signOut(page);

    await signIn(page, seed.second, seed.password);
    await page.goto("/dashboard/finance/approvals");
    await request.getByRole("button", { name: /^Approve/ }).click();
    await dialog(page).getByRole("button", { name: "Approve rates" }).click();
    await expect(request).toHaveCount(0);
    await page.goto(rates);
    await expect(placement.getByText("From Jan 7, 2030")).toBeVisible();

    await page.goto("/dashboard/finance/adjustments");
    const correction = row(page, `Travel for ${seed.onlineClub}`);
    await expect(correction.getByText("No club is billed for this $25.00, so Trivium pays it.")).toBeVisible();
    await noSidewaysScroll(page);
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/adjustments.png`, fullPage: true });
    await correction.getByRole("button", { name: /^Approve/ }).click();
    await expect(dialog(page).getByText("so Trivium pays it")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Approve correction" }).click();
    await expect(correction.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
  });
});
