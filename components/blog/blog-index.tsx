import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogHeader, Body, PageLinks, PostGrid, SearchForm, TopicLinks } from "@/components/blog/public-parts";
import { JsonLd } from "@/components/seo/json-ld";
import { listMetadata } from "@/lib/blog/metadata";
import { blogOpen, categoryList, listPosts, requireOpen } from "@/lib/blog/public";
import { BLOG_PATH, pagePath } from "@/lib/blog/public-paths";
import { blogIndexGraph } from "@/lib/blog/schema";
import { blogCopy } from "@/lib/content/blog";

const indexDescription = (page: number) =>
  page > 1 ? `${blogCopy.description.slice(0, 140)} Page ${page}.` : blogCopy.description;

export async function blogIndexMetadata(page: number): Promise<Metadata> {
  requireOpen(blogOpen);
  const { totalElements } = await listPosts(page);
  return listMetadata({
    title: blogCopy.seoTitle,
    description: indexDescription(page),
    path: pagePath(BLOG_PATH, page),
    number: page,
    index: totalElements > 0,
    feed: true,
  });
}

/** /blog and its later pages. */
export async function BlogIndex({ page }: { page: number }) {
  requireOpen(blogOpen);
  const [posts, categories] = await Promise.all([listPosts(page), categoryList()]);
  if (page > 1 && posts.content.length === 0) {
    notFound();
  }
  return (
    <main>
      <JsonLd data={blogIndexGraph(pagePath(BLOG_PATH, page), blogCopy.seoTitle, indexDescription(page))} />
      <BlogHeader crumbs={[{ name: "Blog", href: BLOG_PATH }]} title={blogCopy.title} intro={blogCopy.lede}>
        <TopicLinks label="Categories" items={categories} />
        {posts.totalElements > 0 ? <SearchForm /> : null}
      </BlogHeader>
      <Body>
        {posts.totalElements === 0 ? <p className="text-ink-muted">{blogCopy.empty}</p> : null}
        <PostGrid posts={posts.content} firstIsTop />
        <PageLinks page={page} size={posts.size} total={posts.totalElements} base={BLOG_PATH} />
      </Body>
    </main>
  );
}
