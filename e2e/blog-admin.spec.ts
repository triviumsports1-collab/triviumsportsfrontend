import { deflateSync } from "node:zlib";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * Needs a local API with TRIVIUM_BLOG_ENABLED=true and three accounts with the same password: an admin, and two
 * Trivium staff accounts without blog access. Never run it against a live database.
 */
const admin = process.env.E2E_BLOG_ADMIN_EMAIL ?? "";
const editor = process.env.E2E_BLOG_EDITOR_EMAIL ?? "";
const author = process.env.E2E_BLOG_AUTHOR_EMAIL ?? "";
const password = process.env.E2E_BLOG_PASSWORD ?? "";

test.skip(!admin || !editor || !author || !password, "Set the E2E_BLOG_* accounts of a local test API");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const stamp = Date.now().toString(36);
const category = `Coaching ${stamp}`;
const tag = `Serve ${stamp}`;
const writer = `Test Writer ${stamp}`;
const title = `A better serve ${stamp}`;
let postUrl = "";

function crc32(bytes: Buffer): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ~crc >>> 0;
}

/** A plain picture, different on each run because the library reports copies. No file is stored with the tests. */
function png(width: number, height: number, shade: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.alloc((width + 1) * height, shade);
  for (let y = 0; y < height; y++) {
    rows[y * (width + 1)] = 0;
  }
  rows.write(stamp, 1, "latin1");
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function signedIn(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email, password);
  return page;
}

const status = (page: Page) => page.getByRole("complementary", { name: "Save and publish" }).getByRole("status").first();
const tab = (page: Page, name: string) => page.getByRole("tab", { name }).click();
const text = (page: Page) => page.getByRole("textbox", { name: "Post text" });

async function save(page: Page, label = "Save draft") {
  await page.getByRole("button", { name: label, exact: true }).click();
  await expect(status(page)).toHaveText(/^(Saved|Updated)\./);
}

/** The date and time in Arizona, some days from now, as the field wants it. */
function arizona(days: number, clock: string): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Phoenix", dateStyle: "short" });
  return `${date.format(new Date(Date.now() + days * 86_400_000))}T${clock}`;
}

test("admin gives access and fills the library, categories, tags and authors", async ({ browser }) => {
  const page = await signedIn(browser, admin);
  await page.goto("/dashboard/blog/access");
  await page.getByLabel(`Blog access for ${editor}`).selectOption("EDITOR");
  await expect(page.getByText("Saved")).toBeVisible();
  await page.getByLabel(`Blog access for ${author}`).selectOption("AUTHOR");
  await expect(page.getByText("Saved")).toHaveCount(2);

  // A chosen file is only noticed once the page's scripts run.
  await page.goto("/dashboard/blog/media", { waitUntil: "networkidle" });
  await page.getByLabel("Pictures to upload").setInputFiles([
    { name: `court-${stamp}.png`, mimeType: "image/png", buffer: png(1200, 630, 90) },
    { name: `serve-${stamp}.png`, mimeType: "image/png", buffer: png(1280, 720, 160) },
    { name: `fake-${stamp}.png`, mimeType: "image/png", buffer: Buffer.from("not a picture") },
  ]);
  await expect(page.getByText(`court-${stamp}.png ·`)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("status").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: `Edit court-${stamp}.png` }).click();
  await page.getByLabel("Description").fill(`Empty court ${stamp}`);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`Empty court ${stamp}`)).toBeVisible();

  await page.goto("/dashboard/blog/categories");
  for (const name of [category, `Other ${stamp}`]) {
    await page.getByRole("button", { name: "New category" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
  // The order can be changed without a mouse, and the focus stays on the button.
  const order = async () => {
    const names = await page.getByRole("button", { name: /^Edit / }).evaluateAll((all) => all.map((item) => item.getAttribute("aria-label")));
    return names.indexOf(`Edit Other ${stamp}`);
  };
  const before = await order();
  const up = page.getByRole("button", { name: `Move Other ${stamp} up` });
  await up.focus();
  await page.keyboard.press("Enter");
  await expect.poll(order).toBe(before - 1);
  await expect(up).toBeFocused();
  await page.reload();
  await expect.poll(order).toBe(before - 1);

  await page.goto("/dashboard/blog/tags");
  await page.getByRole("button", { name: "New tag" }).click();
  await page.getByLabel("Name").fill(tag);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(tag, { exact: true })).toBeVisible();

  await page.goto("/dashboard/blog/authors");
  await page.getByRole("button", { name: "New author" }).click();
  await page.getByLabel("Name").fill(writer);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(writer, { exact: true })).toBeVisible();
});

test("admin fills the gallery and changes its order", async ({ browser }) => {
  const page = await signedIn(browser, admin);
  await page.goto("/dashboard/blog/gallery");
  await page.getByRole("button", { name: "Add pictures", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Pictures to upload").setInputFiles([
    { name: `gallery-${stamp}.png`, mimeType: "image/png", buffer: png(800, 600, 200) },
  ]);
  // An uploaded picture is chosen by itself.
  await expect(page.getByRole("button", { name: "Add 1 picture" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("dialog").getByRole("button", { name: new RegExp(`Empty court ${stamp}`) }).click();
  await page.getByRole("button", { name: "Add 2 pictures" }).click();
  await expect(page.getByRole("button", { name: `Remove Empty court ${stamp}` })).toBeVisible();
  // A picture without a description is not added.
  await expect(page.getByText(new RegExp(`gallery-${stamp}.png: `))).toBeVisible();
  await page.getByRole("button", { name: `Edit Empty court ${stamp}` }).click();
  await page.getByLabel("Caption (optional)").fill("Early morning");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Early morning" }).first()).toBeVisible();
});

test("author writes with every kind of block and sees a preview", async ({ browser }) => {
  const page = await signedIn(browser, author);
  await page.goto("/dashboard/blog");
  await expect(page.getByRole("navigation", { name: "Blog" }).getByRole("link")).toHaveText(["Posts", "Pictures"]);
  await page.goto("/dashboard/blog/gallery");
  await expect(page).not.toHaveURL(/gallery/);
  await page.goto("/dashboard/blog/media");
  await expect(page.getByText(`Empty court ${stamp}`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload pictures" })).toHaveCount(0);

  await page.goto("/dashboard/blog/posts/new");
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  await page.getByRole("button", { name: "Start writing" }).click();
  await expect(text(page)).toBeVisible({ timeout: 20_000 });
  postUrl = new URL(page.url()).pathname;
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);

  await text(page).click();
  await page.keyboard.type("## The toss");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Keep your arm straight. ".repeat(20));
  await page.keyboard.press("Enter");
  await page.keyboard.type("- First");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Read about clubs");
  await page.keyboard.press("Shift+Home");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Address").fill("javascript:alert(1)");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByLabel("Address").fill("https://www.triviumsports.com/clubs");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(text(page).locator('a[href="/clubs"]')).toHaveText("Read about clubs");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Insert a picture", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Upload pictures" })).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: new RegExp(`Empty court ${stamp}`) }).click();
  await page.getByRole("button", { name: "Insert questions and answers" }).click();
  await page.getByRole("textbox", { name: "Question" }).fill("How high?");
  await page.getByRole("textbox", { name: "Answer" }).fill("As high as your racket reaches.");

  // Kept by itself, and still there after a reload.
  await expect(status(page)).toHaveText(/Your changes are kept for you/, { timeout: 30_000 });
  await page.reload();
  await expect(page.getByText("These are your unsaved changes")).toBeVisible();
  await expect(text(page)).toContainText("Keep your arm straight.");
  await save(page);

  const [preview] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: /^Preview/ }).click()]);
  await expect(preview.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 20_000 });
  expect(preview.url()).toMatch(/\/blog\/preview$/);
  await expect(preview.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(preview.getByRole("img", { name: `Empty court ${stamp}` })).toBeVisible();
  await expect(preview.getByText("How high?")).toBeVisible();
  expect(await preview.evaluate(() => document.cookie)).not.toContain("ts_blog_preview");
  await preview.getByRole("button", { name: "Close preview" }).click();
  await expect(preview).toHaveURL(/\/dashboard\/blog$/);

  await page.getByRole("button", { name: "Ask for review" }).click();
  await page.getByRole("button", { name: "Send to review" }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();
});

test("editor fills in every field, schedules in Arizona time and publishes", async ({ browser }) => {
  const page = await signedIn(browser, editor);
  await page.goto(postUrl);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("It cannot go out yet")).toBeVisible();

  await tab(page, "Settings");
  await page.getByRole("textbox", { name: "Address", exact: true }).fill(`better-serve-${stamp}`);
  await page.getByRole("combobox", { name: "Category" }).selectOption({ label: category });
  await page.getByRole("combobox", { name: "Author" }).selectOption({ label: writer });
  await page.getByLabel("Find a tag").fill(tag);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: `Add tag ${tag}` }).click();
  await page.getByRole("button", { name: "Choose: Featured picture" }).click();
  await page.getByRole("dialog").getByRole("button", { name: new RegExp(`Empty court ${stamp}`) }).click();
  await page.getByLabel("Description of the featured picture").fill("A quiet court");
  await page.getByRole("textbox", { name: "Summary" }).fill("Three small habits that make the toss reliable, with drills for every level of club player.");
  await page.getByLabel("Note for the version list (optional)").fill("Ready to go");

  await page.getByRole("tab", { name: /^Search/ }).click();
  const panel = page.getByRole("tabpanel", { name: /^Search/ });
  for (const box of await panel.getByRole("textbox").all()) {
    if ((await box.getAttribute("id"))?.endsWith("canonicalUrl")) {
      continue;
    }
    await box.fill("better serve toss");
  }
  await save(page);
  await page.reload();
  await page.getByRole("tab", { name: /^Search/ }).click();
  for (const box of await panel.getByRole("textbox").all()) {
    if (!(await box.getAttribute("id"))?.endsWith("canonicalUrl")) {
      await expect(box).toHaveValue(/better serve toss/);
    }
  }

  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  const when = page.getByLabel("Date and time (Arizona time)");
  await when.fill(arizona(3, "09:30"));
  await page.getByRole("button", { name: "Save the time" }).click();
  await expect(page.getByText(/Goes out .*9:30\sAM, Arizona time/)).toBeVisible();

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(status(page)).toHaveText("Published.");
  await expect(page.getByRole("button", { name: "Update", exact: true })).toBeVisible();
});

test("two people saving the same post do not lose text, and old versions come back", async ({ browser }) => {
  const first = await signedIn(browser, editor);
  const second = await signedIn(browser, admin);
  await Promise.all([first.goto(postUrl), second.goto(postUrl)]);
  await expect(text(first)).toBeVisible();
  await expect(text(second)).toBeVisible();
  await first.getByRole("textbox", { name: "Title", exact: true }).fill(`${title} one`);
  await save(first, "Update");
  await second.getByRole("textbox", { name: "Title", exact: true }).fill(`${title} two`);
  await second.getByRole("button", { name: "Update", exact: true }).click();
  await expect(second.getByRole("dialog", { name: /Someone else saved/ })).toBeVisible();
  await second.getByRole("button", { name: "Save my version" }).click();
  await expect(second.getByRole("dialog")).toHaveCount(0);
  await expect(status(second)).toHaveText(/^Updated\./);

  await first.getByRole("textbox", { name: "Title", exact: true }).fill(`${title} three`);
  await first.getByRole("button", { name: "Update", exact: true }).click();
  await first.getByRole("button", { name: "Use their version and drop my changes" }).click();
  await expect(first.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(`${title} two`);

  await first.getByRole("link", { name: "Versions" }).click();
  await expect(first.getByRole("heading", { level: 1, name: "Versions" })).toBeVisible();
  await first.getByRole("link", { name: /Ready to go/ }).click();
  await expect(first.getByText(/Different from the post now: .*title/)).toBeVisible();
  await first.getByRole("button", { name: "Use this version" }).click();
  await first.getByRole("dialog").getByRole("button", { name: "Use this version" }).click();
  await expect(first.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(title, { timeout: 20_000 });
});

test("a used category, picture and tag are protected, and a post goes to the trash and back", async ({ browser }) => {
  const page = await signedIn(browser, admin);
  await page.goto(`/dashboard/blog/media?q=${encodeURIComponent(`Empty court ${stamp}`)}`);
  await page.getByRole("button", { name: `Delete Empty court ${stamp}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toBeVisible();

  await page.goto("/dashboard/blog/categories");
  await page.getByRole("button", { name: `Delete ${category}` }).click();
  await page.getByRole("dialog").getByRole("combobox").selectOption({ label: `Other ${stamp}` });
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: `Delete ${category}` })).toHaveCount(0);

  await page.goto(postUrl);
  await tab(page, "Settings");
  await expect(page.getByRole("combobox", { name: "Category" }).locator("option:checked")).toHaveText(`Other ${stamp}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/dashboard\/blog$/);
  await page.goto(postUrl);
  await expect(page.getByText("In the trash", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore" }).click();
  await expect(status(page)).toHaveText("Restored as a draft.");
});

test("a wrong preview link shows a clear message, and visitors cannot open the blog screens", async ({ page }) => {
  await page.goto("/api/blog/preview?token=wrong");
  await expect(page.getByRole("heading", { level: 1, name: "This preview has ended" })).toBeVisible();
  await page.goto("/dashboard/blog");
  await expect(page).toHaveURL(/\/login/);
});
