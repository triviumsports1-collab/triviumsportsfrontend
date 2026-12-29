import { expect, test } from "@playwright/test";
import { axe, standInTurnstile } from "./helpers";

const FORM_PAGES = ["/clubs", "/contact", "/get-started?path=coach"];

/** Build the site with any NEXT_PUBLIC_TURNSTILE_SITE_KEY and set E2E_TURNSTILE=1. Cloudflare itself is never asked. */
test.describe("the spam check", () => {
  test.skip(!process.env.E2E_TURNSTILE, "Set E2E_TURNSTILE=1 when the site was built with a Turnstile key.");

  for (const path of FORM_PAGES) {
    test(`${path} loads it only when the form is touched, and once`, async ({ page }) => {
      const asked = await standInTurnstile(page);
      let token: unknown;
      await page.route("**/api/v1/forms/*/submissions", (route) => {
        token = (route.request().postDataJSON() as { captchaToken?: string }).captchaToken;
        return route.fulfill({ status: 422, contentType: "application/json", body: '{"detail":"Not saved."}' });
      });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(asked).toEqual([]);

      const fields = page.locator("main form :is(input, select, textarea):not(#trivium-website)");
      await fields.first().focus();
      await expect.poll(() => asked.length).toBe(1);
      for (const field of await fields.all()) {
        const kind = await field.evaluate((node) => (node instanceof HTMLInputElement ? node.type : node.tagName.toLowerCase()));
        if (kind === "select") await field.selectOption({ index: 1 }).catch(() => field.selectOption({ index: 0 }));
        else if (kind === "checkbox" || kind === "radio") await field.check();
        else await field.fill({ email: "visitor@triviumsports.test", number: "2", date: "2027-05-20" }[kind] ?? "Test answer");
      }
      await page.locator("main form button[type=submit]").click();
      await expect(page.getByText("Not saved.")).toBeVisible();
      expect(token).toBe("stand-in");
      expect(asked).toHaveLength(1);
    });
  }
});

test("text on every public page has enough contrast, and lists hold only list items", async ({ page, request }) => {
  test.setTimeout(120_000);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((match) => match[1] || "/");
  expect(paths.length).toBeGreaterThan(20);
  const found: string[] = [];
  for (const path of paths) {
    await page.goto(path);
    for (const finding of await axe(page)) {
      if (/^(color-contrast|list|listitem):/.test(finding)) found.push(`${path} ${finding}`);
    }
  }
  expect(found).toEqual([]);
});
