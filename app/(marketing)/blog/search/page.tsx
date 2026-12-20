import type { Metadata } from "next";
import { headers } from "next/headers";
import { BlogHeader, Body, PageLinks, PostGrid, SearchForm } from "@/components/blog/public-parts";
import { blogOpen, requireOpen, searchPosts, type SearchResult } from "@/lib/blog/public";
import { BLOG_PATH, pageOf, SEARCH_PATH } from "@/lib/blog/public-paths";

export const metadata: Metadata = { title: "Search the blog", robots: { index: false, follow: true } };

export default async function BlogSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireOpen(blogOpen);
  const query = await searchParams;
  const q = [query.q].flat()[0]?.trim().slice(0, 200) ?? "";
  const page = pageOf([query.page].flat()[0]) ?? 1;
  const sent = await headers();
  const visitor = sent.get("x-forwarded-for")?.split(",")[0]?.trim() || sent.get("x-real-ip")?.trim() || "";
  const { found, problem }: SearchResult = q ? await searchPosts(q, page, visitor) : { found: null, problem: null };
  const total = found?.totalElements ?? 0;
  return (
    <main>
      <BlogHeader
        crumbs={[
          { name: "Blog", href: BLOG_PATH },
          { name: "Search", href: SEARCH_PATH },
        ]}
        title="Search the blog"
      >
        <SearchForm q={q} />
      </BlogHeader>
      <Body>
        <p role="status" className="mb-6 break-words text-ink">
          {problem ?? (found ? (total === 0 ? `Nothing found for “${q}”.` : `${total} ${total === 1 ? "post" : "posts"} for “${q}”`) : "")}
        </p>
        {found ? (
          <>
            <PostGrid posts={found.content} />
            <PageLinks
              page={page}
              size={found.size}
              total={total}
              base={SEARCH_PATH}
              href={(number) => `${SEARCH_PATH}?${new URLSearchParams({ q, page: String(number) })}`}
            />
          </>
        ) : null}
      </Body>
    </main>
  );
}
