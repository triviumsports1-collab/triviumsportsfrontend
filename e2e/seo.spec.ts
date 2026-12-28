import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * SEO health check (SEO strategy "What to measure": every published page indexable).
 *
 * Crawls the site the way a search engine starts: robots.txt → sitemap → every listed
 * URL, and fails if anything submitted for indexing could not be indexed.
 *
 * Runs in CI against the local production build. Point it at the live site to monitor
 * production:  PLAYWRIGHT_BASE_URL=https://www.triviumsports.com npx playwright test e2e/seo.spec.ts
 */

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

function attr(html: string, pattern: RegExp): string | undefined {
  const match = html.match(pattern);
  return match ? decode(match[1]) : undefined;
}

async function sitemapUrls(request: APIRequestContext): Promise<{ origin: string; locs: string[] }> {
  const robots = await request.get("/robots.txt");
  expect(robots.status(), "robots.txt").toBe(200);
  const sitemapLine = (await robots.text()).match(/^Sitemap:\s*(\S+)/im);
  expect(sitemapLine, "robots.txt declares a Sitemap").toBeTruthy();
  const sitemapUrl = new URL(sitemapLine![1]);
  const sitemap = await request.get(sitemapUrl.pathname);
  expect(sitemap.status(), "sitemap.xml").toBe(200);
  const locs = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]).trim());
  return { origin: sitemapUrl.origin, locs };
}

test("robots.txt and sitemap agree on one canonical origin", async ({ request }, testInfo) => {
  const { origin, locs } = await sitemapUrls(request);
  expect(locs.length, "sitemap lists pages").toBeGreaterThan(0);
  for (const loc of locs) {
    expect(new URL(loc).origin, `${loc} uses the sitemap's origin`).toBe(origin);
  }
  // Against a real host (not localhost/CI), the canonical origin must be the host that
  // actually serves the site. A canonical origin that only redirects is a mixed signal.
  const base = new URL(String(testInfo.project.use.baseURL ?? "http://localhost"));
  if (!/^(localhost|127\.0\.0\.1)$/.test(base.hostname)) {
    expect(origin, `sitemap/canonical origin must be the serving origin ${base.origin}`).toBe(base.origin);
  }
});

test("every sitemap URL is indexable and well-formed", async ({ request }) => {
  const { locs } = await sitemapUrls(request);
  const problems: string[] = [];

  for (const loc of locs) {
    const { pathname, search } = new URL(loc);
    const response = await request.get(pathname + search, { maxRedirects: 0 });
    const status = response.status();
    if (status !== 200) {
      problems.push(`${loc}: HTTP ${status} (sitemap URLs must answer 200 directly, no redirect)`);
      continue;
    }
    const html = await response.text();
    const head = html.slice(0, html.indexOf("</head>") + 1 || undefined);

    const title = attr(head, /<title>([^<]*)<\/title>/);
    const description = attr(head, /<meta name="description" content="([^"]*)"/);
    const canonical = attr(head, /<link rel="canonical" href="([^"]*)"/);
    const robots = attr(head, /<meta name="robots" content="([^"]*)"/) ?? "";
    const ogUrl = attr(head, /<meta property="og:url" content="([^"]*)"/);
    const ogImage = attr(head, /<meta property="og:image" content="([^"]*)"/);
    const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;

    if (!title) problems.push(`${loc}: missing <title>`);
    else if (title.length > 60) problems.push(`${loc}: title ${title.length} chars (> 60): ${title}`);
    if (!description) problems.push(`${loc}: missing meta description`);
    else if (description.length > 155) problems.push(`${loc}: description ${description.length} chars (> 155)`);
    if (canonical !== loc) problems.push(`${loc}: canonical is ${canonical ?? "missing"}`);
    if (/noindex/i.test(robots)) problems.push(`${loc}: robots meta says "${robots}"`);
    if (ogUrl !== loc) problems.push(`${loc}: og:url is ${ogUrl ?? "missing"}`);
    if (h1Count !== 1) problems.push(`${loc}: ${h1Count} <h1> elements (expected exactly 1)`);

    if (ogImage) {
      const image = await request.get(new URL(ogImage).pathname);
      if (image.status() !== 200) problems.push(`${loc}: og:image ${ogImage} → HTTP ${image.status()}`);
    } else {
      problems.push(`${loc}: missing og:image`);
    }

    const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    if (scripts.length === 0) problems.push(`${loc}: no JSON-LD`);
    // Judge the page's structured data as a whole (it may be split across several scripts).
    const nodes: Array<Record<string, unknown>> = [];
    for (const [, json] of scripts) {
      try {
        const data = JSON.parse(json.replace(/\\u003c/g, "<"));
        nodes.push(...(data["@graph"] ?? [data]));
      } catch {
        problems.push(`${loc}: JSON-LD does not parse`);
      }
    }
    if (scripts.length > 0 && !nodes.some((node) => /Page$/.test(String(node["@type"])))) {
      problems.push(`${loc}: JSON-LD has no WebPage-type node`);
    }
    if (nodes.some((node) => node["@type"] === "JobPosting") && !pathname.startsWith("/jobs/")) {
      problems.push(`${loc}: JobPosting outside /jobs/ (strategy: never on role-type or state pages)`);
    }
  }

  expect(problems, problems.join("\n")).toEqual([]);
});

test("internal links resolve and no published page is orphaned", async ({ request }) => {
  const { locs } = await sitemapUrls(request);
  const published = new Set(locs.map((loc) => new URL(loc).pathname.replace(/\/$/, "") || "/"));
  const inbound = new Map<string, Set<string>>([...published].map((path) => [path, new Set<string>()]));
  const linkStatus = new Map<string, number>();
  const problems: string[] = [];

  for (const source of published) {
    const html = await (await request.get(source)).text();
    const hrefs = new Set(
      [...html.matchAll(/<a\b[^>]*\bhref="(\/(?!\/)[^"#]*)/g)].map((m) => decode(m[1]).split("?")[0].replace(/\/$/, "") || "/"),
    );
    for (const href of hrefs) {
      if (!linkStatus.has(href)) {
        linkStatus.set(href, (await request.get(href, { maxRedirects: 0 })).status());
      }
      const status = linkStatus.get(href)!;
      if (status !== 200) problems.push(`${source} links to ${href} → HTTP ${status}`);
      if (href !== source) inbound.get(href)?.add(source);
    }
  }
  for (const [path, sources] of inbound) {
    if (path !== "/" && sources.size === 0) problems.push(`${path} is in the sitemap but no other page links to it`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("account pages ask not to be listed, and search engines may read that", async ({ request }) => {
  const rules = await (await request.get("/robots.txt")).text();
  const { locs } = await sitemapUrls(request);
  for (const page of ["/dashboard", "/dashboard/ops/leads", "/login", "/kiosk", "/forgot-password", "/reset-password", "/verify-email", "/invite"]) {
    const answer = await request.get(page, { maxRedirects: 0 });
    expect(answer.headers()["x-robots-tag"], page).toContain("noindex");
    // Blocked in robots.txt, the page could still be listed, because "noindex" is never read.
    expect(rules, page).not.toContain(`Disallow: /${page.split("/")[1]}`);
    expect(locs.some((loc) => new URL(loc).pathname.startsWith(page)), `${page} in the sitemap`).toBe(false);
  }
  for (const page of ["/", "/coaches"]) {
    expect((await request.get(page)).headers()["x-robots-tag"], page).toBeUndefined();
  }
});

test("Google Search Console can verify the site", async ({ request }) => {
  const answer = await request.get("/googlea4c281c8e7f787cf.html", { maxRedirects: 0 });
  expect(answer.status()).toBe(200);
  expect((await answer.text()).trim()).toBe("google-site-verification: googlea4c281c8e7f787cf.html");
});
