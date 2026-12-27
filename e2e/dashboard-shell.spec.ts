import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { MENUS } from "../tests/saas/access-matrix";
import { fixtureFile, PERSONAS, readFixture, type Persona } from "./dashboard-fixture";
import { signIn, signOut } from "./helpers";

/** The frame around every dashboard page. E2E_DASHBOARD_FIXTURE=... npx playwright test dashboard-shell */
const AXE = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
const WIDTHS = [360, 768, 1280, 1920];

const menu = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function enter(page: Page, persona: Persona) {
  const seed = readFixture();
  await signIn(page, seed[persona], seed.password);
  await page.goto("/dashboard");
  await expect(page.locator("h1")).toBeVisible();
}

/** All axe findings in the frame, open menus included. */
async function axe(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    type Result = { violations: { id: string; nodes: { target: unknown[] }[] }[] };
    const { axe } = window as unknown as { axe: { run: (context: Document) => Promise<Result> } };
    return (await axe.run(document)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  });
}

test.describe("dashboard shell", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ timeout: 120_000 });

  for (const persona of PERSONAS) {
    test(`${persona}: menu, widths and accessibility`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await enter(page, persona);
      // Folded groups are in the page but hidden, so this reads all of them.
      const words = await menu(page).first().locator("a").allTextContents();
      expect(words).toEqual(MENUS[persona]);
      expect(await axe(page)).toEqual([]);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(spill, `sideways scroll at ${width}`).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize({ width: 360, height: 780 });
      await expect(page.getByRole("button", { name: "Sidebar", exact: true })).toBeHidden();
      await page.getByRole("button", { name: "Open menu" }).click();
      expect(await axe(page)).toEqual([]);
    });
  }

  test("the phone menu works with the keyboard and closes after a choice", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await enter(page, "clubAdmin");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await drawer.getByRole("link", { name: "Shifts" }).click();
    await expect(page).toHaveURL(/\/club\/shifts$/);
    await expect(drawer).toBeHidden();
    await open.click();
    await expect(drawer.getByRole("link", { name: "Shifts" })).toHaveAttribute("aria-current", "page");
  });

  test("a hidden sidebar stays hidden after a reload", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await enter(page, "ops");
    const toggle = page.getByRole("button", { name: "Sidebar" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(menu(page)).toBeHidden();
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(menu(page)).toBeHidden();
    await toggle.click();
    await expect(menu(page)).toBeVisible();
  });

  test("the breadcrumb leads back and the tab has the page's name", async ({ page }) => {
    const seed = readFixture();
    await enter(page, "finance");
    await page.goto(`/dashboard/finance/payouts/${seed.payoutBatchId}`);
    await expect(page).toHaveTitle("Payout batch | Trivium Sports");
    const trail = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(trail.getByRole("listitem")).toHaveText([/Coach pay/, /Payouts/, /Payout batch/]);
    await trail.getByRole("link", { name: "Payouts" }).click();
    await expect(page).toHaveURL(/\/finance\/payouts$/);
  });

  test("skipping to the content and signing out", async ({ page }) => {
    await enter(page, "ops");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    await page.getByRole("button", { name: "Your account" }).click();
    await expect(page.getByRole("link", { name: "Security" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "Security" })).toBeHidden();
    await signOut(page);
  });

  test("the hours page may ask for a location when opened from the menu", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await enter(page, "coach");
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().isNavigationRequest() && r.url().endsWith("/coach/timesheets")),
      menu(page).getByRole("link", { name: "Hours" }).click(),
    ]);
    expect(response.headers()["permissions-policy"]).toContain("geolocation=(self)");
  });
});
