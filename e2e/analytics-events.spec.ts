import { expect, test, type Page } from "@playwright/test";

/**
 * Needs no API: the reply to a form is given here, so no lead is saved. Build the site with
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY= (empty): the spam check does not pass on localhost.
 */
type Sent = [command: string, name: string, params: Record<string, string>];

/** Stands in for gtag.js, which is never loaded on localhost, and keeps clicked links on the page. */
async function record(page: Page) {
  await page.addInitScript(() => {
    const sent: unknown[][] = [];
    Object.assign(window, { sent, gtag: (...args: unknown[]) => sent.push(args) });
    window.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("a")) event.preventDefault();
    });
  });
}
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: Sent[] }).sent);

async function answerForms(page: Page, status: number) {
  await page.route("**/api/v1/forms/*/submissions", (route) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(status === 201 ? { id: "test" } : { detail: "Not saved." }) }),
  );
}

async function fillRequired(page: Page, form: string) {
  for (const field of await page.locator(`${form} :is(input, select, textarea):not(#trivium-website)`).all()) {
    if (!(await field.isVisible())) continue;
    const kind = await field.evaluate((node) => (node instanceof HTMLInputElement ? node.type : node.tagName.toLowerCase()));
    if (kind === "select") await field.selectOption({ index: 1 }).catch(() => field.selectOption({ index: 0 }));
    else if (kind === "checkbox" || kind === "radio") await field.check();
    else await field.fill({ email: "visitor@triviumsports.test", number: "2", date: "2027-05-20", tel: "+1 555 010 0199" }[kind] ?? "Test answer");
  }
}

for (const path of ["coach", "club", "player"]) {
  test(`an accepted ${path} form is counted once, without any answer`, async ({ page }) => {
    await record(page);
    await answerForms(page, 201);
    await page.goto(`/get-started?path=${path}`);
    await fillRequired(page, "#intake form");
    await page.getByRole("button", { name: "Submit intake" }).click();
    await expect(page.getByText("Your intake is confirmed.")).toBeVisible();
    expect(await sent(page)).toEqual([["event", "generate_lead", { form_path: path }]]);
  });
}

test("a contact message is counted only when it was saved", async ({ page }) => {
  await record(page);
  await answerForms(page, 422);
  await page.goto("/contact");
  await fillRequired(page, "main form");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("Not saved.")).toBeVisible();
  expect(await sent(page)).toEqual([]);

  await page.unroute("**/api/v1/forms/*/submissions");
  await answerForms(page, 201);
  await send.click();
  await expect(page.getByText("Message sent.")).toBeVisible();
  expect(await sent(page)).toEqual([["event", "contact_submit", {}]]);
});

test("a message caught by the spam trap is not counted", async ({ page }) => {
  await record(page);
  await answerForms(page, 201);
  await page.goto("/contact");
  await fillRequired(page, "main form");
  await page.locator("#trivium-website").evaluate((node: HTMLInputElement) => (node.value = "spam"));
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message sent.")).toBeVisible();
  expect(await sent(page)).toEqual([]);
});

test("WhatsApp, email and guide links are counted with their place", async ({ page }) => {
  await record(page);
  await page.goto("/contact");
  await page.getByRole("link", { name: "WhatsApp Trivium Sports" }).click();
  await page.locator('main a[href^="mailto:"]').first().click();
  await page.locator('footer a[href^="https://wa.me/"]').click();
  await page.locator("footer a[href='/coaches']").first().click();
  expect(await sent(page)).toEqual([
    ["event", "whatsapp_click", { placement: "float" }],
    ["event", "email_click", { placement: "page" }],
    ["event", "whatsapp_click", { placement: "footer" }],
  ]);

  await page.goto("/guides/how-to-hire-a-tennis-pro");
  await page.locator("[data-guide-cta] a").click();
  expect(await sent(page)).toEqual([["event", "guide_cta_click", { guide: "how-to-hire-a-tennis-pro", form_path: "club" }]]);
});
