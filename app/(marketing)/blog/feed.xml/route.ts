import { buildFeed } from "@/lib/blog/feed";
import { blogFeed, blogOpen } from "@/lib/blog/public";
import { BLOG_PATH } from "@/lib/blog/public-paths";
import { feedPath } from "@/lib/blog/schema";
import { blogCopy } from "@/lib/content/blog";
import { site } from "@/lib/site";

/** Refreshed by the blog's cache tags, and at least hourly. */
export const revalidate = 3600;

/** RSS 2.0: the newest 20 published posts that search engines may keep. 404 while the blog is hidden. */
export async function GET(): Promise<Response> {
  if (!blogOpen) {
    return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const xml = buildFeed(await blogFeed(), {
    title: blogCopy.title,
    description: blogCopy.description,
    siteUrl: site.url,
    blogPath: BLOG_PATH,
    feedPath,
  });
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
