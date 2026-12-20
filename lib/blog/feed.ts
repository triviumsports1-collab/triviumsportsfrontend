import type { FeedItem } from "@/lib/blog/types";

/*
 * RSS 2.0 for /blog/feed.xml. Every value is escaped, so nothing a writer types can close an element early, and
 * characters XML does not allow are dropped. Addresses are absolute, as feed readers need them.
 */

export type FeedChannel = { title: string; description: string; siteUrl: string; blogPath: string; feedPath: string };

// Control characters other than tab, line feed and carriage return, lone surrogates and U+FFFE/U+FFFF are not XML.
const NOT_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

export function xmlText(value: string): string {
  return value
    .replace(NOT_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RFC 822 date, as RSS 2.0 asks: "Mon, 21 Dec 2026 17:00:00 GMT". */
export const rssDate = (iso: string) => new Date(iso).toUTCString();

const tag = (name: string, value: string) => `<${name}>${xmlText(value)}</${name}>`;

function item(entry: FeedItem, channel: FeedChannel): string {
  const url = channel.siteUrl + entry.path;
  return [
    "<item>",
    tag("title", entry.title),
    tag("link", url),
    `<guid isPermaLink="true">${xmlText(url)}</guid>`,
    tag("pubDate", rssDate(entry.publishedAt)),
    tag("dc:creator", entry.author),
    ...entry.categories.map((name) => tag("category", name)),
    tag("description", entry.excerpt),
    tag("content:encoded", entry.html),
    "</item>",
  ].join("");
}

export function buildFeed(items: FeedItem[], channel: FeedChannel): string {
  const newest = items
    .map((entry) => entry.modifiedAt ?? entry.publishedAt)
    .sort()
    .at(-1);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "<channel>",
    tag("title", channel.title),
    tag("link", channel.siteUrl + channel.blogPath),
    tag("description", channel.description),
    "<language>en-us</language>",
    ...(newest ? [tag("lastBuildDate", rssDate(newest))] : []),
    `<atom:link href="${xmlText(channel.siteUrl + channel.feedPath)}" rel="self" type="application/rss+xml"/>`,
    ...items.map((entry) => item(entry, channel)),
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
}
