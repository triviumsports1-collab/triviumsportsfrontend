import { expect, test, type Page } from "@playwright/test";
import { fixtureFile, readFixture } from "./dashboard-fixture";
import { axe, signIn } from "./helpers";

/**
 * The public forms ask what is published on the Forms page. E2E_DASHBOARD_FIXTURE=... npx playwright test public-forms
 * Build the site with NEXT_PUBLIC_TURNSTILE_SITE_KEY= (empty): the spam check does not pass on localhost.
 */
type Definition = { title?: string; required?: string[]; properties: Record<string, Record<string, unknown>> };

async function labels(page: Page, form: string): Promise<string[]> {
  const all = page.locator(`${form} label:not([for="trivium-website"])`);
  await expect(all.first()).toBeVisible();
  return (await all.allInnerTexts()).map((label) => label.replace(/\s*\*$/, ""));
}

/** Without the green of the public design and the floating chat link, which are not part of the forms. */
const formFindings = async (page: Page) => (await axe(page)).filter((finding) => !/^(color-contrast|region):/.test(finding));

async function publish(page: Page, slug: string, change: (definition: Definition) => Definition) {
  await page.goto("/dashboard/admin/forms");
  await page.getByRole("row").filter({ hasText: slug }).filter({ hasText: "Published" }).getByRole("link").first().click();
  const editor = page.getByLabel("Form definition");
  const next = change(JSON.parse(await editor.inputValue()) as Definition);
  await editor.fill(JSON.stringify(next, null, 2));
  const live = page.url();
  await page.getByRole("button", { name: "Save as new draft" }).click();
  await expect(page).not.toHaveURL(live);
  await page.getByRole("button", { name: new RegExp(`^Publish: ${slug}`) }).click();
  await expect(page.getByRole("dialog")).toContainText("The public page asks the questions of version");
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("status").filter({ hasText: "is published." })).toBeVisible();
}

test.describe("public forms", () => {
  test.skip(!fixtureFile, "Set E2E_DASHBOARD_FIXTURE to the file DashboardE2eServer writes.");
  test.describe.configure({ mode: "serial" });

  test("each path asks its questions in order", async ({ page }) => {
    const form = "#intake form";
    await page.goto("/coaches");
    await expect(page.locator(form)).toBeVisible();
    expect((await labels(page, form)).slice(0, 5)).toEqual(["Full name", "Country you are from", "Country of citizenship", "Sport", "E-mail"]);
    await page.goto("/players");
    expect((await labels(page, form)).slice(0, 3)).toEqual(["Full name", "College you currently attend in the U.S.", "Degree / major"]);
    await page.goto("/clubs");
    expect((await labels(page, form)).slice(0, 3)).toEqual(["Club name", "Contact person name", "E-mail"]);

    await page.goto("/get-started");
    await page.getByRole("button", { name: /^Club or academy/ }).click();
    await expect(page.getByLabel("Number of open coaching positions to fill")).toBeVisible();
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByRole("button", { name: /^Player/ }).click();
    await expect(page.getByLabel("Degree / major")).toBeVisible();
    expect(await formFindings(page)).toEqual([]);
  });

  test("a published question appears on the contact page, and its answer reaches the lead", async ({ page, browser }) => {
    const seed = readFixture();
    const question = `Favourite surface ${Date.now().toString(36)}`;
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto("/contact");
    await expect(visitor.getByLabel("Message")).toBeVisible();

    await signIn(page, seed.superAdmin, seed.password);
    let before: Definition | undefined;
    await publish(page, "contact", (definition) => {
      before = definition;
      const { email, ...others } = definition.properties;
      return {
        ...definition,
        required: [...(definition.required ?? []), "surface"],
        properties: { surface: { type: "string", title: question, enum: ["clay", "grass"] }, email, ...others },
      };
    });
    try {
      await visitor.goto("/contact");
      const form = "main form";
      expect((await labels(visitor, form)).slice(0, 2)).toEqual([question, "E-mail"]);
      await visitor.setViewportSize({ width: 360, height: 780 });
      await visitor.getByRole("button", { name: "Send message" }).click();
      await expect(visitor.getByLabel(question)).toBeFocused();
      await expect(visitor.getByLabel(question)).toHaveAccessibleDescription("Choose an answer.");
      expect(await formFindings(visitor)).toEqual([]);
      expect(await visitor.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      const email = `surface-${Date.now()}@triviumsports.test`;
      await visitor.getByLabel(question).selectOption("clay");
      await visitor.getByLabel("E-mail").fill(email);
      await visitor.getByLabel("Message").fill("We would like to hear about weekend courts.");
      await visitor.getByRole("button", { name: "Send message" }).click();
      await expect(visitor.getByText("Message sent.")).toBeVisible();

      await page.goto("/dashboard/ops/leads?audience=CONTACT");
      await page.getByRole("row").filter({ hasText: email }).getByRole("link").first().click();
      await expect(page.locator("dl")).toContainText("clay");
    } finally {
      await publish(page, "contact", () => before!);
    }
    await visitor.goto("/contact");
    await expect(visitor.getByLabel(question)).toHaveCount(0);
  });

  test("a form does not depend on the addresses the API allows", async ({ request }) => {
    const answer = await request.post("/api/v1/forms/contact/submissions", {
      headers: { Origin: "https://not-allowed.example" },
      data: { payload: { message: "No email." } },
    });
    // The API read the answers. It answers 403 to a browser from an address it does not allow.
    expect(answer.status()).toBe(422);
  });

  test("the editor refuses a public form that nobody could send", async ({ page }) => {
    const seed = readFixture();
    await signIn(page, seed.superAdmin, seed.password);
    await page.goto("/dashboard/admin/forms");
    await page.getByRole("row").filter({ hasText: "contact" }).filter({ hasText: "Published" }).getByRole("link").first().click();
    const editor = page.getByLabel("Form definition");
    await editor.fill('{"title":"Contact","properties":{"message":{"type":"string"}}}');
    await page.getByRole("button", { name: "Save as new draft" }).click();
    await expect(editor).toHaveAccessibleDescription(/needs the question “email”/);
  });
});
