import { describe, expect, it } from "vitest";
import { buildFeed, rssDate, xmlText } from "@/lib/blog/feed";
import type { FeedItem } from "@/lib/blog/types";

const channel = {
  title: "Trivium Sports blog",
  description: "Articles & news",
  siteUrl: "https://www.triviumsports.com",
  blogPath: "/blog",
  feedPath: "/blog/feed.xml",
};

const post = (over: Partial<FeedItem> = {}): FeedItem => ({
  path: "/blog/first-serve",
  title: "First serve",
  excerpt: "A short excerpt.",
  html: '<p>Hello <a href="https://www.triviumsports.com/jobs">jobs</a></p>',
  author: "Sam Lee",
  categories: ["Coaching", "Drills"],
  publishedAt: "2026-12-01T17:00:00Z",
  modifiedAt: null,
  ...over,
});

describe("blog feed", () => {
  it("escapes markup and drops characters XML does not allow", () => {
    expect(xmlText(`a<b>&"c"'\u0001\uFFFE\uD800`)).toBe("a&lt;b&gt;&amp;&quot;c&quot;&apos;");
    expect(xmlText("tab\tline\nemoji 🎾")).toBe("tab\tline\nemoji 🎾");
  });

  it("writes RFC 822 dates", () => {
    expect(rssDate("2026-12-21T17:00:00Z")).toBe("Mon, 21 Dec 2026 17:00:00 GMT");
  });

  it("builds an RSS 2.0 channel with absolute addresses", () => {
    const xml = buildFeed([post(), post({ path: "/blog/second", title: "Second", modifiedAt: "2026-12-10T08:00:00Z" })], channel);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(true);
    expect(xml).toContain("<link>https://www.triviumsports.com/blog</link>");
    expect(xml).toContain('<atom:link href="https://www.triviumsports.com/blog/feed.xml" rel="self" type="application/rss+xml"/>');
    expect(xml).toContain('<guid isPermaLink="true">https://www.triviumsports.com/blog/first-serve</guid>');
    expect(xml).toContain("<pubDate>Tue, 01 Dec 2026 17:00:00 GMT</pubDate>");
    expect(xml).toContain("<lastBuildDate>Thu, 10 Dec 2026 08:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("<dc:creator>Sam Lee</dc:creator><category>Coaching</category><category>Drills</category>");
    expect(xml).toContain("<description>Articles &amp; news</description>");
    expect(xml).toContain(
      "<content:encoded>&lt;p&gt;Hello &lt;a href=&quot;https://www.triviumsports.com/jobs&quot;&gt;jobs&lt;/a&gt;&lt;/p&gt;</content:encoded>",
    );
    expect(xml.match(/<item>/g)).toHaveLength(2);
  });

  it("cannot be broken out of by a title", () => {
    const xml = buildFeed([post({ title: "</title></item><item><title>x" })], channel);
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });

  it("is still valid with no posts", () => {
    const xml = buildFeed([], channel);
    expect(xml).not.toContain("<item>");
    expect(xml).not.toContain("lastBuildDate");
    expect(xml).toContain("</channel>\n</rss>");
  });
});
