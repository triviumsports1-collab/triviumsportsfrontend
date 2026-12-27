import { expect, test, type Page } from "@playwright/test";
import { ACCESS_MATRIX } from "../tests/saas/access-matrix";
import { allRoutes, fixtureFile, PERSONAS, readFixture } from "./dashboard-fixture";
import { signIn } from "./helpers";

/**
 * Types every dashboard address into the browser as every kind of account. Only the pages in the agreed table may open;
 * everything else must end on a page the account can use. Pages that open may not show an error.
 *
 * E2E_DASHBOARD_FIXTURE=... npx playwright test dashboard-access
 */
const DETAIL_PAGES: [RegExp, string][] = [
  [/^\/club\/invoices\/(?!test-checkout$)[^/]+$/, "/club/invoices/[id]"],
  [/^\/finance\/periods\/[^/]+$/, "/finance/periods/[periodId]"],
  [/^\/finance\/payouts\/[^/]+$/, "/finance/payouts/[batchId]"],
  [/^\/ops\/clubs\/[^/]+$/, "/ops/clubs/[id]"],
  [/^\/ops\/coaches\/[^/]+\/records$/, "/ops/coaches/[id]/records"],
  [/^\/ops\/placements\/(?!review$)[^/]+$/, "/ops/placements/[id]"],
];
/** Pages that only pass people on. */
const REDIRECTS: Record<string, string> = { "/ops/players": "/ops/leads", "/admin": "/admin/forms" };

function pageOf(address: string): string {
  const path = address.split("?")[0].replace("/dashboard", "");
  return DETAIL_PAGES.find(([pattern]) => pattern.test(path))?.[1] ?? path;
}

const currentPage = (page: Page) => pageOf(new URL(page.url()).pathname);

test.describe("dashboard access", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ timeout: 300_000 });

  for (const persona of PERSONAS) {
    test(`${persona} opens only their own pages`, async ({ page }) => {
      const seed = readFixture();
      const allowed: readonly string[] = ACCESS_MATRIX[persona];
      await signIn(page, seed[persona], seed.password);
      for (const address of allRoutes(seed)) {
        const wanted = pageOf(address);
        if (wanted === "" || wanted === "/security") continue;
        await page.goto(address, { waitUntil: "load" });
        if (allowed.includes(wanted)) {
          await expect.poll(() => currentPage(page), { message: address }).toBe(REDIRECTS[wanted] ?? wanted);
          await expect(page.locator("h1").first(), address).toBeVisible();
          await expect(page.getByText(/^Could not load|^Workspace error/), address).toHaveCount(0);
        } else {
          // The loading screen is sent first and the redirect follows it, so the address changes after the load.
          await expect.poll(() => currentPage(page), { message: address }).not.toBe(wanted);
          expect(allowed, `${address} led to ${currentPage(page)}`).toContain(currentPage(page));
          // What the server sent for the refused address: a redirect and nothing of the page.
          const refused = await (await page.request.get(address, { maxRedirects: 0 })).text();
          expect(refused, address).toContain("NEXT_REDIRECT");
          expect(refused, address).not.toContain("<h1");
        }
      }
    });
  }

  test("a person without a session is sent to sign in", async ({ page }) => {
    for (const address of allRoutes(readFixture())) {
      await page.goto(address, { waitUntil: "commit" });
      await expect(page, address).toHaveURL(/\/login/);
    }
  });

  test("downloads refuse the wrong role", async ({ page }) => {
    const seed = readFixture();
    await signIn(page, seed.coach, seed.password);
    const payouts = await page.request.get(`/api/ops/payout-export?batchId=${seed.payoutBatchId}`);
    expect(payouts.status()).toBe(403);
    expect((await page.request.get("/api/ops/hiring/export")).status()).toBe(403);
    const leads = await page.request.get("/dashboard/ops/leads/export", { maxRedirects: 0 });
    expect([303, 307]).toContain(leads.status());
  });

  test("shift times are in the venue's time zone", async ({ page }) => {
    const seed = readFixture();
    await signIn(page, seed.coach, seed.password);
    await page.goto("/dashboard/coach/shifts");
    await expect(page.locator("#main").getByRole("listitem").first()).toContainText(/C[SD]T/);
  });
});
