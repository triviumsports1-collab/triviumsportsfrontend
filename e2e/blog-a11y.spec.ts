import path from "node:path";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn, testPicture } from "./helpers";

/**
 * WCAG 2.1 AA checks for the blog: every public page and every dashboard screen, scanned with axe-core (already in the
 * lockfile; nothing is added to the site), plus the keyboard paths axe cannot judge. Needs the same local API, accounts
 * and public switches as blog-public.spec.ts, with comments on. Never run it against a live database.
 */
const api = process.env.API_BASE_URL ?? "http://127.0.0.1:8080";
const email = process.env.E2E_BLOG_ADMIN_EMAIL ?? "";
const password = process.env.E2E_BLOG_PASSWORD ?? "";
const AXE = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");

test.skip(!email || !password, "Set the E2E_BLOG_* accounts of a local test API");
test.describe.configure({ mode: "serial", timeout: 180_000 });

const stamp = Date.now().toString(36);
type Row = { id: string; version: number; path: string };
let token = "";
let post: Row;
let category: Row;
let tag: Row;
let author: Row;

async function call<T = Row>(request: APIRequestContext, method: string, url: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`${api}/api/v1/admin${url}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
  const body = await response.text();
  expect(response.ok(), `${method} ${url}: ${response.status()} ${body}`).toBe(true);
  return (body ? JSON.parse(body) : null) as T;
}

const term = (name: string) => ({ name, slug: null, intro: `About ${name}.`, seoTitle: null, metaDescription: null, ogMediaId: null, robotsIndex: true });
const heading = (text: string) => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });

type Violation = { id: string; impact: string | null; help: string; nodes: { target: string[] }[] };

/** Every WCAG 2.0/2.1 A and AA rule axe knows. Returns readable lines, empty when the page passes. */
async function audit(page: Page, label: string): Promise<string[]> {
  if (!(await page.evaluate(() => "axe" in window))) {
    await page.addScriptTag({ path: AXE });
  }
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: unknown) => Promise<{ violations: Violation[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return result.violations.map(({ id, impact, help, nodes }) => ({ id, impact, help, nodes: nodes.map(({ target }) => ({ target: target.map(String) })) }));
  });
  return violations.map((v) => `${label}: [${v.impact}] ${v.id} - ${v.help} (${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")})`);
}

async function auditAt(page: Page, address: string, problems: string[]) {
  const response = await page.goto(address);
  expect(response?.status(), address).toBe(200);
  await page.waitForLoadState("networkidle");
  problems.push(...(await audit(page, address)));
}

test("set up a post with every kind of block", async ({ request }) => {
  const login = await request.post(`${api}/api/v1/auth/login`, { data: { email, password } });
  token = ((await login.json()) as { accessToken: string }).accessToken;
  const bytes = testPicture(1200, 630, 140, `a11y-${stamp}`);
  const ticket = await call<{ mediaId: string; uploadUrl: string }>(request, "POST", "/media/uploads", {
    contentType: "image/png",
    byteSize: bytes.length,
    fileName: `a11y-${stamp}.png`,
  });
  expect((await request.put(ticket.uploadUrl, { data: bytes, headers: { "Content-Type": "image/png" } })).ok()).toBe(true);
  await call(request, "POST", `/media/${ticket.mediaId}/complete`, { alt: `Net at sunset ${stamp}` });
  category = await call(request, "POST", "/blog/categories", { version: null, parentId: null, page: term(`Tactics ${stamp}`) });
  tag = await call(request, "POST", "/blog/tags", { version: null, page: term(`Doubles ${stamp}`) });
  author = await call(request, "POST", "/blog/authors", {
    version: null,
    userId: null,
    roleTitle: "Club coach",
    credentials: ["Coached for ten years"],
    sameAs: ["https://www.linkedin.com/in/example-a11y"],
    avatarMediaId: ticket.mediaId,
    active: true,
    page: term(`Coach ${stamp}`),
  });
  const draft = await call(request, "POST", "/blog/posts", {
    title: `Doubles positions ${stamp}`,
    slug: `doubles-positions-${stamp}`,
    excerpt: `Where to stand in club doubles, explained point by point, with drills that help pairs move together. ${stamp}.`,
    content: {
      type: "doc",
      content: [
        heading("Serving team"),
        { type: "paragraph", content: [{ type: "text", text: "The net player covers the middle. " }, { type: "text", text: "See our jobs page", marks: [{ type: "link", attrs: { href: "/coaches" } }] }] },
        { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Move as a pair" }] }] }] },
        { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Talk between every point." }] }] },
        { type: "image", attrs: { mediaId: ticket.mediaId, alt: "Two players at the net", caption: "Both at the net" } },
        heading("Returning team"),
        { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "The returner" }] },
        {
          type: "table",
          content: [
            { type: "tableRow", content: ["Position", "Job"].map((text) => ({ type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text }] }] })) },
            { type: "tableRow", content: ["Net", "Poach"].map((text) => ({ type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text }] }] })) },
          ],
        },
        heading("Questions"),
        { type: "faq", attrs: { items: [{ question: "Who takes the middle?", answer: "Usually the player with the forehand there." }] } },
      ],
    },
    featuredMediaId: ticket.mediaId,
    featuredAlt: "A doubles match",
    authorId: author.id,
    primaryCategoryId: category.id,
    tagIds: [tag.id],
    seo: { seoTitle: null, metaDescription: null, focusKeyword: "doubles positions", canonicalUrl: null, robotsIndex: true, robotsFollow: true, ogMediaId: null },
  });
  post = await call(request, "POST", `/blog/posts/${draft.id}/publish`, { version: draft.version });
});

test("public blog pages meet WCAG 2.1 AA", async ({ page }) => {
  const problems: string[] = [];
  for (const address of ["/blog", post.path, category.path, tag.path, author.path, `/blog/search?q=doubles`, "/blog/search", "/blog/unsubscribe", "/gallery"]) {
    await auditAt(page, address, problems);
  }
  // The comment form with its errors and the email field showing, as a reader sees them after a mistake.
  await page.goto(post.path);
  await page.getByRole("button", { name: "Post comment" }).click();
  await page.getByLabel("Email me when my comment appears").check();
  await expect(page.getByText("Enter your name")).toBeVisible();
  problems.push(...(await audit(page, `${post.path} (form errors)`)));
  expect(problems, problems.join("\n")).toEqual([]);
});

test("public pages work from the keyboard", async ({ page }) => {
  await page.goto(post.path);
  // The contents list: Tab reaches its links, Enter moves to the section.
  const contents = page.getByRole("navigation", { name: "Contents" });
  const first = contents.getByRole("link").first();
  await first.focus();
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#serving-team$/);
  // Every interactive element shows where the focus is.
  for (const target of [first, page.getByRole("button", { name: "Post comment" }), page.getByRole("link", { name: "Blog", exact: true }).first()]) {
    await target.focus();
    const ring = await target.evaluate((element) => {
      const style = getComputedStyle(element);
      return style.outlineStyle !== "none" && style.outlineWidth !== "0px" ? "outline" : style.boxShadow !== "none" ? "shadow" : "none";
    });
    expect(ring, await target.evaluate((element) => element.outerHTML.slice(0, 120))).not.toBe("none");
  }
  // Headings go down one level at a time, starting with one h1.
  const levels = await page.locator("main h1, main h2, main h3, main h4").evaluateAll((items) => items.map((item) => Number(item.tagName[1])));
  expect(levels[0]).toBe(1);
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1], `heading order ${levels.join(",")}`).toBeLessThanOrEqual(1));
});

test("public pages reflow at 320 px without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const wide: string[] = [];
  for (const address of ["/blog", post.path, category.path, author.path, "/blog/search?q=doubles", "/gallery"]) {
    await page.goto(address);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) wide.push(`${address}: ${overflow}px wider than the screen`);
  }
  expect(wide, wide.join("\n")).toEqual([]);
});

test("dashboard blog screens meet WCAG 2.1 AA", async ({ page }) => {
  await signIn(page, email, password);
  const problems: string[] = [];
  for (const address of [
    "/dashboard/blog",
    "/dashboard/blog/posts/new",
    `/dashboard/blog/posts/${post.id}`,
    `/dashboard/blog/posts/${post.id}/revisions`,
    "/dashboard/blog/comments",
    "/dashboard/blog/categories",
    "/dashboard/blog/tags",
    "/dashboard/blog/authors",
    "/dashboard/blog/media",
    "/dashboard/blog/gallery",
    "/dashboard/blog/access",
  ]) {
    await auditAt(page, address, problems);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
