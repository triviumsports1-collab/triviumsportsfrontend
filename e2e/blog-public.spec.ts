import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import { testPicture } from "./helpers";

/**
 * Needs the same local API and accounts as blog-admin.spec.ts, with the blog and the gallery public, and a site built
 * with BLOG_PUBLIC_ENABLED=true and GALLERY_PUBLIC_ENABLED=true. Never run it against a live database.
 */
const api = process.env.API_BASE_URL ?? "http://127.0.0.1:8080";
const email = process.env.E2E_BLOG_ADMIN_EMAIL ?? "";
const password = process.env.E2E_BLOG_PASSWORD ?? "";

test.skip(!email || !password, "Set the E2E_BLOG_* accounts of a local test API");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const stamp = Date.now().toString(36);
type Row = { id: string; version: number; path: string };
let token = "";
let picture = "";
let author: Row;
let parent: Row;
let child: Row;
let tag: Row;
let post: Row;

async function call<T = Row>(request: APIRequestContext, method: string, path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`${api}/api/v1/admin${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
  const body = await response.text();
  expect(response.ok(), `${method} ${path}: ${response.status()} ${body}`).toBe(true);
  return (body ? JSON.parse(body) : null) as T;
}

const term = (name: string) => ({
  name,
  slug: null,
  intro: `About ${name}.`,
  seoTitle: null,
  metaDescription: null,
  ogMediaId: null,
  robotsIndex: true,
});

const heading = (text: string) => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });

function input(title: string) {
  return {
    title,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    excerpt: `Three small habits that make your toss reliable, with drills for every level of club player. ${title}.`,
    content: {
      type: "doc",
      content: [
        heading("First"),
        { type: "paragraph", content: [{ type: "text", text: `Toss the ball high, says ${title}. <script>alert(1)</script>` }] },
        { type: "image", attrs: { mediaId: picture, alt: "A racket on clay", caption: "Morning practice" } },
        heading("Second"),
        heading("Third"),
        { type: "faq", attrs: { items: [{ question: "How high?", answer: "As high as you can reach." }] } },
      ],
    },
    featuredMediaId: picture,
    featuredAlt: "A quiet court",
    authorId: author.id,
    primaryCategoryId: child.id,
    tagIds: [tag.id],
    seo: { seoTitle: null, metaDescription: null, focusKeyword: "reliable toss", canonicalUrl: null, robotsIndex: true, robotsFollow: true, ogMediaId: null },
  };
}

async function publish(request: APIRequestContext, title: string): Promise<Row> {
  const draft = await call(request, "POST", "/blog/posts", input(title));
  return call(request, "POST", `/blog/posts/${draft.id}/publish`, { version: draft.version });
}

const open = (request: APIRequestContext, path: string): Promise<APIResponse> => request.get(path, { maxRedirects: 0 });

/** The API tells the website about a change right after it is saved, so this takes a moment at most. */
async function answers(request: APIRequestContext, path: string, status: number, timeout = 10_000) {
  await expect.poll(async () => (await open(request, path)).status(), { timeout, message: path }).toBe(status);
}

async function shows(request: APIRequestContext, path: string, text: string, yes = true) {
  await expect.poll(async () => (await (await open(request, path)).text()).includes(text), { timeout: 10_000, message: path }).toBe(yes);
}

test("set up a category, tag, author and picture", async ({ request }) => {
  const login = await request.post(`${api}/api/v1/auth/login`, { data: { email, password } });
  token = ((await login.json()) as { accessToken: string }).accessToken;
  const bytes = testPicture(1200, 630, 120, `public-${stamp}`);
  const ticket = await call<{ mediaId: string; uploadUrl: string }>(request, "POST", "/media/uploads", {
    contentType: "image/png",
    byteSize: bytes.length,
    fileName: `public-${stamp}.png`,
  });
  expect((await request.put(ticket.uploadUrl, { data: bytes, headers: { "Content-Type": "image/png" } })).ok()).toBe(true);
  await call(request, "POST", `/media/${ticket.mediaId}/complete`, { alt: `Clay court ${stamp}` });
  picture = ticket.mediaId;
  parent = await call(request, "POST", "/blog/categories", { version: null, parentId: null, page: term(`Skills ${stamp}`) });
  child = await call(request, "POST", "/blog/categories", { version: null, parentId: parent.id, page: term(`Serving ${stamp}`) });
  tag = await call(request, "POST", "/blog/tags", { version: null, page: term(`Toss ${stamp}`) });
  author = await call(request, "POST", "/blog/authors", {
    version: null,
    userId: null,
    roleTitle: "Head coach",
    credentials: ["Played college tennis"],
    sameAs: ["https://www.linkedin.com/in/example"],
    avatarMediaId: picture,
    active: true,
    page: term(`Writer ${stamp}`),
  });
});

test("a post appears everywhere as soon as it is published", async ({ request }) => {
  const path = `/blog/reliable-toss-${stamp}`;
  // Also remembered by the website, so publishing has to undo it.
  for (const missing of [path, child.path, tag.path, author.path]) {
    await answers(request, missing, 404);
  }
  post = await publish(request, `Reliable toss ${stamp}`);
  expect(post.path).toBe(path);
  for (const page of [path, child.path, parent.path, tag.path, author.path]) {
    await answers(request, page, 200);
  }
  await shows(request, "/blog", `Reliable toss ${stamp}`);
});

test("a post page is complete, safe and readable", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(post.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Reliable toss ${stamp}`);
  await expect(page.getByText("<script>alert(1)</script>")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText([
    "Home",
    "Blog",
    `Skills ${stamp}`,
    `Serving ${stamp}`,
  ]);
  await expect(page.getByRole("navigation", { name: "Contents" }).getByRole("link")).toHaveCount(3);
  await expect(page.getByText("How high?")).toBeVisible();
  const inText = page.getByRole("img", { name: "A racket on clay" });
  await inText.scrollIntoViewIfNeeded();
  await expect.poll(() => inText.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${post.path}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index, follow/);
  expect((await page.title()).length).toBeLessThanOrEqual(60);
  const share = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await request.get(new URL(share ?? "").pathname)).status()).toBe(200);
  expect(errors).toEqual([]);
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [post.path, "/blog", parent.path, author.path, "/gallery", "/blog/search?q=toss"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("lists have pages with one address each", async ({ request }) => {
  for (let number = 1; number <= 12; number++) {
    await publish(request, `Drill ${number} ${stamp}`);
  }
  await answers(request, `${parent.path}/page/2`, 200);
  await answers(request, "/blog/page/2", 200);
  const second = await (await open(request, `${parent.path}/page/2`)).text();
  expect(second).toContain(`Reliable toss ${stamp}`);
  expect(second).toContain(`${parent.path}/page/2"`);
  expect((await open(request, `${parent.path}/page/1`)).headers().location).toContain(parent.path);
  expect((await open(request, "/blog/page/1")).status()).toBe(308);
  for (const path of ["/blog/page/999", "/blog/page/02", "/blog/page/x", `${parent.path}/page/9`, `${parent.path}/nothing`, "/blog/Wrong"]) {
    expect((await open(request, path)).status(), path).toBe(404);
  }
  // The subcategory without its parent in the address.
  const short = await open(request, child.path.replace(parent.path.split("/").at(-1) + "/", ""));
  expect(short.status()).toBe(308);
  expect(short.headers().location).toContain(child.path);
  const related = await (await open(request, post.path)).text();
  expect(related).toContain("Related posts");
});

test("search finds posts and is not for search engines", async ({ page }) => {
  await page.goto("/blog");
  await page.getByLabel("Search the blog").fill(`Reliable toss ${stamp}`);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/blog\/search\?q=/);
  await expect(page.getByRole("link", { name: `Reliable toss ${stamp}`, exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto("/blog/search?q=%25%25zz");
  await expect(page.getByText("Nothing found")).toBeVisible();
  await page.goto("/blog/search?q=a");
  await expect(page.getByText("Search for 2 to 80 characters.")).toBeVisible();
});

test("the gallery follows the dashboard", async ({ request }) => {
  const item = await call(request, "POST", "/gallery", { mediaId: picture });
  await shows(request, "/gallery", `Clay court ${stamp}`);
  await call(request, "DELETE", `/gallery/${item.id}`);
  await shows(request, "/gallery", `Clay court ${stamp}`, false);
});

test("a new address works at once, and the old one leads to it", async ({ request }) => {
  const old = post.path;
  post = await call(request, "PUT", `/blog/posts/${post.id}`, {
    version: post.version,
    significantUpdate: false,
    note: null,
    post: { ...input(`Reliable toss ${stamp}`), slug: `steady-toss-${stamp}` },
  });
  await answers(request, post.path, 200);
  await expect.poll(async () => (await open(request, old)).headers().location ?? "", { timeout: 10_000 }).toContain(post.path);
  // The website reads the list of old addresses once a minute.
  await answers(request, old, 301, 75_000);
});

test("a removed post disappears at once", async ({ request }) => {
  post = await call(request, "POST", `/blog/posts/${post.id}/unpublish`, { version: post.version });
  await answers(request, post.path, 404);
  await shows(request, "/blog/page/2", `Reliable toss ${stamp}`, false);
  post = await call(request, "POST", `/blog/posts/${post.id}/publish`, { version: post.version });
  await answers(request, post.path, 200);
  await call(request, "POST", `/blog/posts/${post.id}/archive`, { version: post.version, replacementPostId: null });
  await expect.poll(async () => (await open(request, post.path)).status(), { timeout: 10_000 }).toBeGreaterThanOrEqual(404);
  await answers(request, post.path, 410, 75_000);
});

test("only the API may ask for a refresh", async ({ request }) => {
  for (const Authorization of ["", "Bearer wrong"]) {
    expect((await request.post("/api/blog/revalidate", { data: { tags: ["blog:list"] }, headers: { Authorization } })).status()).toBe(401);
  }
});
