import { expect, test } from "@playwright/test";

const FORM_PAGES = [
  "/clubs",
  "/coaches",
  "/players",
  "/contact",
  "/hire-international-tennis-coaches",
  "/seasonal-tennis-coach-recruiting",
  "/opt-tennis-coach-jobs",
  "/us-tennis-academy-placement",
  "/get-started?path=coach",
  "/get-started?path=club",
  "/get-started?path=player",
];

test("the questions of every form are in the HTML the server sends", async ({ request }) => {
  for (const path of FORM_PAGES) {
    const html = await (await request.get(path)).text();
    expect(html.match(/<(input|select|textarea)[^>]* name="(?!website")/g)?.length ?? 0, path).toBeGreaterThanOrEqual(4);
    expect(html, path).toContain('type="email"');
  }
});

test("without a path, or with an unknown one, the visitor chooses", async ({ page }) => {
  for (const path of ["/get-started", "/get-started?path=toString", "/get-started?path=coach&path=club"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Choose your path" })).toBeVisible();
  }
  await page.getByRole("button", { name: /^Club or academy/ }).click();
  await expect(page.getByLabel("Club name")).toBeVisible();
  await page.goto("/get-started?path=coach");
  await expect(page.getByRole("heading", { name: "Coach intake" })).toBeVisible();
  await page.getByRole("button", { name: "Change" }).click();
  await expect(page.getByRole("heading", { name: "Choose your path" })).toBeVisible();
});

test("a form cannot be sent before the scripts run, so no answer reaches the address", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  for (const path of ["/contact", "/clubs"]) {
    await page.goto(path);
    await expect(page.locator("main form button[type=submit]")).toBeDisabled();
    await page.locator("main form input[type=email]").fill("visitor@triviumsports.test");
    await page.keyboard.press("Enter");
    expect(new URL(page.url()).search).toBe("");
  }
  await context.close();
});

test("answers typed before the scripts run are kept", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) errors.push(message.text());
  });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/clubs", { waitUntil: "commit" });
  const name = page.getByLabel("Club name");
  await name.fill("Early Tennis Club");
  await expect(page.locator("main form button[type=submit]")).toBeDisabled();
  release();
  await expect(page.locator("main form button[type=submit]")).toBeEnabled();
  await expect(name).toHaveValue("Early Tennis Club");
  expect(errors).toEqual([]);
});
