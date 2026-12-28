import { expect, test } from "@playwright/test";

const DENYLIST = [
  /\beor\b/i,
  /employer\s+of\s+record/i,
  /\bpayroll\b/i,
  /\bmarkup\b/i,
  /\bbill\s+rate\b/i,
  /\bpay\s+rate\b/i,
  /\bstripe\b/i,
];

test("marketing home has tennis H1 and no commercial ledger terms", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Tennis careers/i);
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Jobs" })).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Coaching after College" }),
  ).toHaveAttribute("href", "/coaching-after-college");
  await expect(page.getByText("Former Division I player")).toHaveCount(0);
  await expect(page.getByText("+1 623-255-0858")).toBeVisible();
  const html = await page.content();
  for (const pattern of DENYLIST) {
    expect(html, `public HTML must not match ${pattern}`).not.toMatch(pattern);
  }
});

test("the menus and the footer link to the blog only while it is open", async ({ page, request }) => {
  const open = (await request.get("/blog")).status() === 200;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  const menu = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Blog", exact: true });
  await expect(menu).toHaveCount(open ? 1 : 0);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Blog", exact: true })).toHaveCount(open ? 1 : 0);
  if (open) {
    await menu.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(menu).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/about");
  await page.getByRole("button", { name: "Open menu" }).click();
  const mobile = page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Blog", exact: true });
  await expect(mobile).toHaveCount(open ? 1 : 0);
});

test("public job board stays unpublished until roles are posted", async ({ page }) => {
  const response = await page.goto("/jobs");
  expect(response?.status()).toBe(404);
  const html = await page.content();
  for (const pattern of DENYLIST) {
    expect(html, `public HTML must not match ${pattern}`).not.toMatch(pattern);
  }
});

test("unauthenticated dashboard redirects to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login(\?|$)/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
});
