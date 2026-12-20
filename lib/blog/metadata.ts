import type { Metadata } from "next";
import { feedLink } from "@/lib/blog/schema";
import type { ImageView, SeoView } from "@/lib/blog/types";
import { absoluteUrl } from "@/lib/seo";
import { site } from "@/lib/site";

const TITLE_MAX = 60;

/** Adds the page number or the brand only while the title still fits in search results. */
export function fitTitle(title: string, suffix: string): string {
  return title.length + suffix.length <= TITLE_MAX ? `${title}${suffix}` : title;
}

function image(picture: ImageView | null, title: string) {
  return picture
    ? { url: absoluteUrl(picture.path), width: picture.width, height: picture.height, alt: picture.alt || title }
    : { url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: title };
}

/** For lists of posts and the gallery. */
export function listMetadata(page: {
  title: string;
  description: string;
  path: string;
  number?: number;
  index: boolean;
  picture?: ImageView | null;
  /** Blog pages point feed readers at /blog/feed.xml. */
  feed?: boolean;
}): Metadata {
  const later = page.number && page.number > 1 ? `, page ${page.number}` : "";
  const title = later ? `${page.title.slice(0, TITLE_MAX - later.length)}${later}` : fitTitle(page.title, ` | ${site.name}`);
  const url = absoluteUrl(page.path);
  const picture = image(page.picture ?? null, page.title);
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: url, ...(page.feed ? { types: feedLink } : {}) },
    robots: { index: page.index, follow: true },
    openGraph: { type: "website", url, siteName: site.name, locale: "en_US", title, description: page.description, images: [picture] },
    twitter: { card: "summary_large_image", title, description: page.description, images: [picture] },
  };
}

/**
 * The API only accepts canonical addresses on this site, and builds them from its own setting. The website keeps the
 * path and puts its own origin in front, so canonical, og:url, structured data and the sitemap always agree.
 */
export function ownCanonical(canonicalUrl: string): string {
  const url = new URL(canonicalUrl);
  return absoluteUrl(`${url.pathname}${url.search}`);
}

export function postMetadata(post: { path: string; seo: SeoView; publishedAt: string | null; modifiedAt: string | null }): Metadata {
  const { seo } = post;
  const picture = image(seo.ogImage, seo.ogTitle);
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: ownCanonical(seo.canonicalUrl), types: feedLink },
    robots: { index: seo.index, follow: seo.follow },
    openGraph: {
      type: "article",
      url: absoluteUrl(post.path),
      siteName: site.name,
      locale: "en_US",
      title: seo.ogTitle,
      description: seo.ogDescription,
      images: [picture],
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.modifiedAt ?? undefined,
    },
    twitter: { card: seo.twitterCard, title: seo.twitterTitle, description: seo.twitterDescription, images: [picture] },
  };
}
