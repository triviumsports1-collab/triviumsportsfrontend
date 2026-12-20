import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn, testPicture } from "./helpers";

/**
 * Needs the local API and accounts of blog-public.spec.ts with TRIVIUM_BLOG_COMMENTS_ENABLED=true, plus a moderator
 * (E2E_BLOG_MODERATOR_EMAIL) and an author. Never run it against a live database.
 */
const api = process.env.API_BASE_URL ?? "http://127.0.0.1:8080";
const adminEmail = process.env.E2E_BLOG_ADMIN_EMAIL ?? "";
const moderatorEmail = process.env.E2E_BLOG_MODERATOR_EMAIL ?? "";
const authorEmail = process.env.E2E_BLOG_AUTHOR_EMAIL ?? "";
const password = process.env.E2E_BLOG_PASSWORD ?? "";

test.skip(!adminEmail || !moderatorEmail || !authorEmail || !password, "Set the E2E_BLOG_* accounts of a local test API");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const stamp = Date.now().toString(36);
const reader = `Reader ${stamp}`;
let token = "";
let postPath = "";

async function call<T>(request: APIRequestContext, method: string, path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`${api}/api/v1/admin${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
  const body = await response.text();
  expect(response.ok(), `${method} ${path}: ${response.status()} ${body}`).toBe(true);
  return (body ? JSON.parse(body) : null) as T;
}

type Queued = { id: string; name: string; body: string; status: string };

async function waiting(request: APIRequestContext, name: string): Promise<Queued> {
  const queue = await call<{ content: Queued[] }>(request, "GET", `/blog/comments?status=PENDING&q=${encodeURIComponent(name)}`);
  const found = queue.content.find((item) => item.name === name);
  expect(found, `${name} is waiting`).toBeTruthy();
  return found as Queued;
}

/** The page is kept by the website and refreshed when the API says so, so this takes a moment at most. */
async function pageShows(request: APIRequestContext, text: string, yes = true) {
  await expect
    .poll(async () => (await (await request.get(postPath)).text()).includes(text), { timeout: 10_000, message: text })
    .toBe(yes);
}

async function writeComment(page: Page, name: string, body: string) {
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Comment", { exact: true }).fill(body);
  await page.getByLabel("I am 18 or older").check();
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByRole("status").filter({ hasText: "awaiting moderation" })).toBeVisible();
}

test("set up a published post", async ({ request }) => {
  const login = await request.post(`${api}/api/v1/auth/login`, { data: { email: adminEmail, password } });
  token = ((await login.json()) as { accessToken: string }).accessToken;
  const bytes = testPicture(1200, 630, 80, `comments-${stamp}`);
  const ticket = await call<{ mediaId: string; uploadUrl: string }>(request, "POST", "/media/uploads", {
    contentType: "image/png",
    byteSize: bytes.length,
    fileName: `comments-${stamp}.png`,
  });
  expect((await request.put(ticket.uploadUrl, { data: bytes, headers: { "Content-Type": "image/png" } })).ok()).toBe(true);
  await call(request, "POST", `/media/${ticket.mediaId}/complete`, { alt: `Net ${stamp}` });
  const page = (name: string) => ({ name, slug: null, intro: `About ${name}.`, seoTitle: null, metaDescription: null, ogMediaId: null, robotsIndex: true });
  const category = await call<{ id: string }>(request, "POST", "/blog/categories", { version: null, parentId: null, page: page(`Talk ${stamp}`) });
  const author = await call<{ id: string }>(request, "POST", "/blog/authors", {
    version: null,
    userId: null,
    roleTitle: "Coach",
    credentials: [],
    sameAs: [],
    avatarMediaId: null,
    active: true,
    page: page(`Coach ${stamp}`),
  });
  const title = `Comments welcome ${stamp}`;
  const draft = await call<{ id: string; version: number }>(request, "POST", "/blog/posts", {
    title,
    slug: `comments-welcome-${stamp}`,
    excerpt: `A post that readers can answer, with a short summary long enough for search results. ${title}.`,
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Say hello" }] },
        { type: "paragraph", content: [{ type: "text", text: "Tell us how your season is going." }] },
      ],
    },
    featuredMediaId: ticket.mediaId,
    featuredAlt: "A net",
    authorId: author.id,
    primaryCategoryId: category.id,
    tagIds: [],
    seo: { seoTitle: null, metaDescription: null, focusKeyword: "season", canonicalUrl: null, robotsIndex: true, robotsFollow: true, ogMediaId: null },
  });
  const post = await call<{ path: string }>(request, "POST", `/blog/posts/${draft.id}/publish`, { version: draft.version });
  postPath = post.path;
});

test("a comment waits for a moderator, then appears", async ({ page, request }) => {
  await page.goto(postPath);
  await expect(page.getByRole("heading", { name: "Comments", exact: true })).toBeVisible();
  await expect(page.getByText("No comments yet.")).toBeVisible();
  // Checked in the browser first.
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  await expect(page.getByText("Confirm that you are 18 or older")).toBeVisible();
  // Email is asked only for those who want emails.
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(0);
  await page.getByLabel("Email me when my comment appears").check();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(`reader-${stamp}@example.com`);

  await writeComment(page, reader, `Great drill <b>${stamp}</b>, more at https://example.com/drills.`);
  // Nothing is public yet.
  await pageShows(request, `Great drill`, false);

  await page.context().clearCookies();
  await signIn(page, moderatorEmail, password);
  await page.goto("/dashboard/blog/comments");
  await expect(page.getByRole("navigation", { name: "Blog" }).getByRole("link")).toHaveText(["Comments"]);
  const item = page.getByRole("article", { name: reader });
  await expect(item).toContainText(`Great drill <b>${stamp}</b>`);
  await expect(item.getByText("Asked for emails")).toBeVisible();
  // Reader links are not clickable here.
  await expect(item.getByRole("link", { name: /example\.com/ })).toHaveCount(0);
  await item.getByRole("button", { name: `Approve the comment by ${reader}` }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 comment done" })).toBeVisible();
  await expect(page.getByRole("article", { name: reader })).toHaveCount(0);

  await pageShows(request, reader);
  await page.goto(postPath);
  const shown = page.locator("article[id^=comment-]").filter({ hasText: reader });
  await expect(shown).toContainText(`<b>${stamp}</b>`);
  await expect(shown.getByRole("link", { name: "https://example.com/drills" })).toHaveAttribute("rel", "ugc nofollow noopener");
  await expect(page.getByRole("heading", { name: "Comments (1)" })).toBeVisible();
});

test("replies nest, and the team's replies are marked", async ({ page, request }) => {
  await page.goto(postPath);
  await page.getByRole("button", { name: `Reply to ${reader}` }).click();
  await expect(page.getByText(`Replying to ${reader}`)).toBeVisible();
  await expect(page.getByLabel("Comment", { exact: true })).toBeFocused();
  await writeComment(page, `Second ${stamp}`, "Same here, thanks.");

  const reply = await waiting(request, `Second ${stamp}`);
  await call(request, "POST", "/blog/comments/actions", { ids: [reply.id], action: "APPROVED" });
  await call(request, "POST", `/blog/comments/${reply.id}/replies`, { body: `Glad it helps ${stamp}` });
  await pageShows(request, `Glad it helps ${stamp}`);
  await page.reload();
  const first = page.locator("article[id^=comment-]").filter({ hasText: reader }).locator("xpath=..");
  await expect(first.locator("ol article")).toHaveCount(2);
  const team = page.locator("article[id^=comment-]").filter({ hasText: `Glad it helps ${stamp}` });
  await expect(team.getByText("Team", { exact: true })).toBeVisible();
  // Three levels deep is the end of a conversation.
  await expect(team.getByRole("button", { name: /^Reply/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Comments (3)" })).toBeVisible();
});

test("spam and deleted comments leave the page", async ({ page, request }) => {
  await page.goto(postPath);
  await writeComment(page, `Spammer ${stamp}`, "Buy cheap rackets now");
  const spam = await waiting(request, `Spammer ${stamp}`);
  await call(request, "POST", "/blog/comments/actions", { ids: [spam.id], action: "APPROVED" });
  await pageShows(request, "Buy cheap rackets");
  await call(request, "POST", "/blog/comments/actions", { ids: [spam.id], action: "SPAM" });
  await pageShows(request, "Buy cheap rackets", false);
});

test("only moderators reach the queue", async ({ page, request }) => {
  await signIn(page, authorEmail, password);
  // Authors write posts or, before blog-admin.spec.ts gives them access, have no blog at all.
  await page.goto("/dashboard/blog/comments");
  await expect(page).not.toHaveURL(/comments/);
  await expect(page.getByRole("link", { name: "Comments", exact: true })).toHaveCount(0);
  const login = await request.post(`${api}/api/v1/auth/login`, { data: { email: authorEmail, password } });
  const author = ((await login.json()) as { accessToken: string }).accessToken;
  const denied = await request.get(`${api}/api/v1/admin/blog/comments`, { headers: { Authorization: `Bearer ${author}` } });
  expect(denied.status()).toBe(403);

  await page.context().clearCookies();
  await signIn(page, moderatorEmail, password);
  await page.goto("/dashboard/blog");
  await expect(page).toHaveURL(/\/dashboard\/blog\/comments$/);
});

test("the stop-emails page needs the link from an email", async ({ page }) => {
  await page.goto("/blog/unsubscribe");
  await expect(page.getByText("This page needs the link from one of our emails")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto("/blog/unsubscribe#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
  await page.getByRole("button", { name: "Stop emails" }).click();
  await expect(page.getByText("This link has expired or was already used")).toBeVisible();
});
