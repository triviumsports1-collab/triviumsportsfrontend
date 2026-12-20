import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { testPicture } from "./helpers";

/**
 * Search engines and feed readers: sitemap.xml, /blog/feed.xml and the structured data of blog pages. Needs the same
 * local API, accounts and public switches as blog-public.spec.ts. Never run it against a live database.
 * seo.spec.ts then checks every blog address the sitemap lists, like any other page.
 */
const api = process.env.API_BASE_URL ?? "http://127.0.0.1:8080";
const email = process.env.E2E_BLOG_ADMIN_EMAIL ?? "";
const password = process.env.E2E_BLOG_PASSWORD ?? "";
const site = "https://www.triviumsports.com";

test.skip(!email || !password, "Set the E2E_BLOG_* accounts of a local test API");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const stamp = Date.now().toString(36);
type Row = { id: string; version: number; path: string };
type Node = Record<string, unknown>;
let token = "";
let shown: Row;
let hidden: Row;
let category: Row;
let author: Row;

async function call<T = Row>(request: APIRequestContext, method: string, path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`${api}/api/v1/admin${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
  const body = await response.text();
  expect(response.ok(), `${method} ${path}: ${response.status()} ${body}`).toBe(true);
  return (body ? JSON.parse(body) : null) as T;
}

const term = (name: string) => ({ name, slug: null, intro: `About ${name}.`, seoTitle: null, metaDescription: null, ogMediaId: null, robotsIndex: true });

async function publish(request: APIRequestContext, title: string, picture: string, robotsIndex: boolean): Promise<Row> {
  const draft = await call(request, "POST", "/blog/posts", {
    title,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    excerpt: `How club players warm up before a match, step by step, with a short routine for every level. ${title}.`,
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Warm up" }] },
        { type: "paragraph", content: [{ type: "text", text: `Start slowly & build up, says ${title}. <b>Then</b> rally.` }] },
        { type: "faq", attrs: { items: [{ question: "How long?", answer: "Ten minutes is enough." }] } },
      ],
    },
    featuredMediaId: picture,
    featuredAlt: "Players warming up",
    authorId: author.id,
    primaryCategoryId: category.id,
    tagIds: [],
    seo: { seoTitle: null, metaDescription: null, focusKeyword: "warm up", canonicalUrl: null, robotsIndex, robotsFollow: true, ogMediaId: null },
  });
  return call(request, "POST", `/blog/posts/${draft.id}/publish`, { version: draft.version });
}

/** Parses with the browser's own XML parser, so a feed reader would accept it too. */
async function parseXml(page: Page, xml: string) {
  return page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const error = doc.getElementsByTagName("parsererror")[0];
    const items = [...doc.getElementsByTagName("item")].map((item) => ({
      link: item.getElementsByTagName("link")[0]?.textContent ?? "",
      guid: item.getElementsByTagName("guid")[0]?.textContent ?? "",
      title: item.getElementsByTagName("title")[0]?.textContent ?? "",
      pubDate: item.getElementsByTagName("pubDate")[0]?.textContent ?? "",
      content: item.getElementsByTagNameNS("http://purl.org/rss/1.0/modules/content/", "encoded")[0]?.textContent ?? "",
    }));
    const urls = [...doc.getElementsByTagNameNS("http://www.sitemaps.org/schemas/sitemap/0.9", "url")].map((url) => ({
      loc: url.getElementsByTagNameNS("http://www.sitemaps.org/schemas/sitemap/0.9", "loc")[0]?.textContent ?? "",
      lastmod: url.getElementsByTagNameNS("http://www.sitemaps.org/schemas/sitemap/0.9", "lastmod")[0]?.textContent ?? "",
      images: [...url.getElementsByTagNameNS("http://www.google.com/schemas/sitemap-image/1.1", "loc")].map((loc) => loc.textContent ?? ""),
    }));
    return { error: error?.textContent ?? null, root: doc.documentElement.nodeName, version: doc.documentElement.getAttribute("version"), items, urls };
  }, xml);
}

async function graphOf(request: APIRequestContext, path: string): Promise<{ nodes: Node[]; head: string }> {
  const response = await request.get(path, { maxRedirects: 0 });
  expect(response.status(), path).toBe(200);
  const html = await response.text();
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts, `${path} has one JSON-LD document`).toHaveLength(1);
  const data = JSON.parse(scripts[0][1]) as Node;
  expect(data["@context"]).toBe("https://schema.org");
  return { nodes: data["@graph"] as Node[], head: html.slice(0, html.indexOf("</head>")) };
}

const ofType = (nodes: Node[], type: string) => nodes.find((node) => node["@type"] === type);

test("set up and publish a post, and a noindex post", async ({ request }) => {
  const login = await request.post(`${api}/api/v1/auth/login`, { data: { email, password } });
  token = ((await login.json()) as { accessToken: string }).accessToken;
  const bytes = testPicture(1200, 630, 80, `seo-${stamp}`);
  const ticket = await call<{ mediaId: string; uploadUrl: string }>(request, "POST", "/media/uploads", {
    contentType: "image/png",
    byteSize: bytes.length,
    fileName: `seo-${stamp}.png`,
  });
  expect((await request.put(ticket.uploadUrl, { data: bytes, headers: { "Content-Type": "image/png" } })).ok()).toBe(true);
  await call(request, "POST", `/media/${ticket.mediaId}/complete`, { alt: `Warm up ${stamp}` });
  category = await call(request, "POST", "/blog/categories", { version: null, parentId: null, page: term(`Fitness ${stamp}`) });
  author = await call(request, "POST", "/blog/authors", {
    version: null,
    userId: null,
    roleTitle: "Fitness coach",
    credentials: [],
    sameAs: ["https://www.linkedin.com/in/example-seo"],
    avatarMediaId: null,
    active: true,
    page: term(`Trainer ${stamp}`),
  });
  shown = await publish(request, `Match warm up ${stamp}`, ticket.mediaId, true);
  hidden = await publish(request, `Hidden warm up ${stamp}`, ticket.mediaId, false);
});

test("the feed is valid RSS 2.0 with the newest indexable posts", async ({ request, page }) => {
  await expect
    .poll(async () => (await (await request.get("/blog/feed.xml")).text()).includes(`${shown.path}</link>`), { timeout: 15_000 })
    .toBe(true);
  const response = await request.get("/blog/feed.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");
  const feed = await parseXml(page, await response.text());
  expect(feed.error).toBeNull();
  expect(feed.root).toBe("rss");
  expect(feed.version).toBe("2.0");
  expect(feed.items.length).toBeGreaterThan(0);
  expect(feed.items.length).toBeLessThanOrEqual(20);
  for (const item of feed.items) {
    expect(item.link.startsWith(`${site}/blog/`), item.link).toBe(true);
    expect(item.guid).toBe(item.link);
    expect(new Date(item.pubDate).toString()).not.toBe("Invalid Date");
  }
  const mine = feed.items.find((item) => item.link === site + shown.path)!;
  expect(mine.title).toBe(`Match warm up ${stamp}`);
  // The post's text, as escaped HTML: what a writer typed stays text.
  expect(mine.content).toContain("Start slowly &amp; build up");
  expect(mine.content).toContain("&lt;b&gt;Then&lt;/b&gt;");
  expect(feed.items.some((item) => item.link === site + hidden.path)).toBe(false);
});

test("the sitemap lists the post with its picture and leaves out the noindex post", async ({ request, page }) => {
  await expect
    .poll(async () => (await (await request.get("/sitemap.xml")).text()).includes(site + shown.path), { timeout: 15_000 })
    .toBe(true);
  const sitemap = await parseXml(page, await (await request.get("/sitemap.xml")).text());
  expect(sitemap.error).toBeNull();
  expect(sitemap.root).toBe("urlset");
  const entry = sitemap.urls.find((url) => url.loc === site + shown.path)!;
  expect(new Date(entry.lastmod).toString()).not.toBe("Invalid Date");
  expect(entry.images).toHaveLength(1);
  expect(entry.images[0]).toMatch(new RegExp(`^${site}/media/`));
  expect(sitemap.urls.some((url) => url.loc === `${site}/blog`)).toBe(true);
  expect(sitemap.urls.some((url) => url.loc === site + hidden.path)).toBe(false);
  // One post is a thin archive: its category and writer pages are noindex and stay out.
  expect(sitemap.urls.some((url) => url.loc === site + category.path)).toBe(false);
  // Older posts are reached through /blog/page/2 and later, so those pages are listed too.
  if ((await (await request.get("/blog")).text()).includes('href="/blog/page/2"')) {
    expect(sitemap.urls.some((url) => url.loc === `${site}/blog/page/2`)).toBe(true);
  }
  // The rest of the site is still there.
  expect(sitemap.urls.some((url) => url.loc === `${site}/coaches`)).toBe(true);
});

test("a post has BlogPosting, its writer, FAQ and breadcrumbs, and links the feed", async ({ request }) => {
  const { nodes, head } = await graphOf(request, shown.path);
  const url = site + shown.path;
  const article = ofType(nodes, "BlogPosting")!;
  expect(article).toMatchObject({
    "@id": `${url}#article`,
    headline: `Match warm up ${stamp}`,
    articleSection: `Fitness ${stamp}`,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    publisher: { "@id": `${site}/#organization` },
    author: { "@id": `${site}${author.path}#person` },
    image: { width: 1200, height: 630 },
  });
  expect(Date.parse(String(article.datePublished))).not.toBeNaN();
  expect(Date.parse(String(article.dateModified))).not.toBeNaN();
  expect(ofType(nodes, "Person")).toMatchObject({ url: site + author.path, sameAs: ["https://www.linkedin.com/in/example-seo"] });
  expect(ofType(nodes, "WebPage")).toMatchObject({ url });
  expect((ofType(nodes, "FAQPage")!.mainEntity as Node[])[0]).toMatchObject({ name: "How long?" });
  const crumbs = (ofType(nodes, "BreadcrumbList")!.itemListElement as Node[]).map((item) => item.item);
  expect(crumbs).toEqual([site, `${site}/blog`, site + category.path, url]);
  const organization = nodes.find((node) => node["@id"] === `${site}/#organization`)!;
  expect(organization.logo).toMatchObject({ width: 512, height: 512 });
  const feedLink = head.match(/<link rel="alternate" type="application\/rss\+xml"[^>]*>/)?.[0] ?? "";
  expect(feedLink).toContain(`href="${site}/blog/feed.xml"`);
  expect(feedLink).toContain('title="Trivium Sports blog"');
});

test("the index, a category and a writer's page describe themselves", async ({ request }) => {
  const index = await graphOf(request, "/blog");
  expect(ofType(index.nodes, "CollectionPage")).toMatchObject({ url: `${site}/blog`, mainEntity: { "@id": `${site}/blog#blog` } });
  expect(ofType(index.nodes, "Blog")).toBeDefined();
  const section = await graphOf(request, category.path);
  expect(ofType(section.nodes, "CollectionPage")).toMatchObject({ url: site + category.path });
  const writer = await graphOf(request, author.path);
  expect(ofType(writer.nodes, "ProfilePage")).toMatchObject({ mainEntity: { "@id": `${site}${author.path}#person` } });
});

test("a removed post leaves the feed and the sitemap", async ({ request }) => {
  await call(request, "POST", `/blog/posts/${shown.id}/unpublish`, { version: shown.version });
  await expect.poll(async () => (await (await request.get("/blog/feed.xml")).text()).includes(shown.path), { timeout: 15_000 }).toBe(false);
  await expect.poll(async () => (await (await request.get("/sitemap.xml")).text()).includes(site + shown.path), { timeout: 15_000 }).toBe(false);
});
