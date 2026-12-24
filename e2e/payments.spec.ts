import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { signIn, signOut } from "./helpers";

/**
 * Two-way payments with the test provider. Needs the API started by PaymentsE2eServer (backend docs/runbooks.md,
 * "Payments") and the file it writes: E2E_PAYMENTS_FIXTURE=... npx playwright test payments
 */
const file = process.env.E2E_PAYMENTS_FIXTURE;
type Fixture = Record<
  "password" | "finance" | "second" | "club" | "coach" | "onlineClub" | "onlineClubId" | "offlineClub" | "offlineClubId" | "batchId",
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

  async function noSidewaysScroll(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }

  test("a club pays online and the invoice shows as paid", async ({ page }) => {
    await signIn(page, seed.finance, seed.password);
    await page.goto("/dashboard/finance/invoices");
    for (const club of [seed.onlineClub, seed.offlineClub]) {
      await page.getByRole("button", { name: `Issue invoice: ${club}` }).click();
      await expect(page.getByRole("status").filter({ hasText: `Invoice sent to ${club}` })).toBeVisible();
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
    const invoice = row(page, seed.offlineClub);
    await invoice.getByRole("button", { name: /^Record payment/ }).click();
    await page.getByLabel(/^Amount received/).fill("7000");
    await page.getByLabel("How was it paid?").selectOption("CHEQUE");
    await page.getByLabel("Payment reference").fill("4242 4242 4242 4242");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(invoice.getByRole("alert")).toContainText("exactly $7,200.00");
    await page.getByLabel(/^Amount received/).fill("7200.00");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(invoice.getByRole("alert")).toContainText("card number");
    await page.getByLabel("Payment reference").fill("CHK 1042");
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(invoice.getByText("waiting for a second person")).toBeVisible();
    await expect(invoice.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
    await signOut(page);

    await signIn(page, seed.second, seed.password);
    await page.goto("/dashboard/finance/invoices");
    await invoice.getByRole("button", { name: "Approve $7,200.00" }).click();
    await expect(invoice.getByRole("status")).toContainText("Approved");
    await invoice.getByRole("button", { name: /^Void payment/ }).click();
    await page.getByLabel("Why was this payment wrong?").fill("Check belonged to another club");
    await page.getByRole("button", { name: "Void payment", exact: true }).click();
    await expect(invoice.getByText("Payment: voided")).toBeVisible();
    await invoice.getByRole("button", { name: "All payments" }).click();
    await expect(invoice.getByText("ref CHK 1042")).toBeVisible();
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
    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/payouts/${seed.batchId}`);
    await page.getByRole("button", { name: "Record payment" }).click();
    await page.getByLabel("How was it paid?").selectOption("BANK_TRANSFER");
    await page.getByLabel("Payment reference").fill("WIRE 77");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("ref WIRE 77")).toBeVisible();
    await signOut(page);

    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/pay");
    await expect(page.getByText(/Bank transfer · ref WIRE 77/)).toBeVisible();
    await signOut(page);

    await signIn(page, seed.finance, seed.password);
    await page.goto(`/dashboard/finance/payouts/${seed.batchId}`);
    await page.getByRole("button", { name: "Recorded by mistake" }).click();
    await page.getByLabel("What happened?").fill("Wrong coach picked");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Recorded by mistake, still owed")).toBeVisible();
    await signOut(page);

    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/pay");
    await expect(page.getByText("Not sent yet, still owed to you")).toBeVisible();
  });
});
