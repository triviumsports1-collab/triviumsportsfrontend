import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { allRoutes, fixtureFile, PERSONAS, readFixture, type DashboardFixture, type Persona } from "./dashboard-fixture";
import { signIn } from "./helpers";

/**
 * Opens every dashboard address as every kind of account and writes down what happened: where the person ended up,
 * axe results, sideways scroll on a phone, and pictures of each home page and one finance flow. It records and does
 * not judge, so the same run can be compared before and after a change.
 *
 * E2E_DASHBOARD_FIXTURE=... E2E_REPORT_DIR=... npx playwright test dashboard-audit
 */
const reportDir = process.env.E2E_REPORT_DIR;
const AXE = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
const PHONE = { width: 360, height: 780 };
const DESKTOP = { width: 1280, height: 900 };

type Finding = { id: string; impact: string | null; count: number; example: string };
type Visit = {
  route: string;
  status: number;
  landedOn: string;
  heading: string;
  errorPanel: boolean;
  phoneOverflow: number;
  axe: Finding[];
};

async function axeFindings(page: Page): Promise<Finding[]> {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    type Result = { violations: { id: string; impact: string | null; nodes: { target: unknown[] }[] }[] };
    const axe = (window as unknown as { axe: { run: (context: Document, options: unknown) => Promise<Result> } }).axe;
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
    const { violations } = await axe.run(document, { runOnly: { type: "tag", values: tags } });
    return violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length, example: nodes[0].target.map(String).join(" ") }));
  });
}

async function pictures(page: Page, name: string, address: string) {
  for (const [label, size] of [["desktop", DESKTOP], ["mobile", PHONE]] as const) {
    await page.setViewportSize(size);
    await page.goto(address, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(String(reportDir), `${name}-${label}.png`), fullPage: true });
  }
  await page.setViewportSize(DESKTOP);
}

test.describe("dashboard audit", () => {
  test.skip(!fixtureFile || !reportDir, "Needs E2E_DASHBOARD_FIXTURE and E2E_REPORT_DIR");
  test.describe.configure({ timeout: 900_000 });
  let seed: DashboardFixture;

  test.beforeAll(() => {
    seed = readFixture();
    mkdirSync(String(reportDir), { recursive: true });
  });

  for (const persona of PERSONAS) {
    test(`${persona}: every address`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await signIn(page, seed[persona as Persona], seed.password);
      const visits: Visit[] = [];
      for (const route of allRoutes(seed)) {
        const response = await page.goto(route, { waitUntil: "networkidle" });
        // A redirect can finish after the page went quiet: the heading comes first, then the address it belongs to.
        const heading = await page.locator("h1").first().innerText({ timeout: 5_000 }).catch(() => "");
        await page.waitForLoadState("networkidle");
        const landed = new URL(page.url());
        expect(landed.pathname, `${persona} was signed out at ${route}`).not.toBe("/login");
        const redirected = landed.pathname !== route.split("?")[0];
        const visit: Visit = {
          route,
          status: response?.status() ?? 0,
          landedOn: landed.pathname + landed.search,
          heading,
          errorPanel: (await page.getByText(/^Could not load|^Workspace error/).count()) > 0,
          phoneOverflow: 0,
          axe: [],
        };
        if (!redirected) {
          visit.axe = await axeFindings(page);
          await page.setViewportSize(PHONE);
          visit.phoneOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
          await page.setViewportSize(DESKTOP);
        }
        visits.push(visit);
      }
      writeFileSync(path.join(String(reportDir), `${persona}.json`), JSON.stringify(visits, null, 1));
      await pictures(page, `home-${persona}`, "/dashboard");
      if (persona === "finance") {
        await pictures(page, "finance-1-periods", "/dashboard/finance/periods");
        await pictures(page, "finance-2-period", `/dashboard/finance/periods/${seed.closedPeriodId}`);
        await pictures(page, "finance-3-payouts", "/dashboard/finance/payouts");
        await pictures(page, "finance-4-batch", `/dashboard/finance/payouts/${seed.payoutBatchId}`);
      }
    });
  }
});
