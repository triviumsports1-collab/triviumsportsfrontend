import { requirePage } from "@/lib/api/server";
import { TagManager } from "@/components/blog/tag-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pager } from "@/components/saas/pager";
import { SearchForm } from "@/components/saas/search-form";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { allTags, blogGet, picturesById } from "@/lib/blog/server";
import type { Tag } from "@/lib/blog/types";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/blog/tags");

export default async function BlogTagsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/blog/tags");
  const query = await searchParams;
  const q = query.q?.slice(0, 100) ?? "";
  const [tags, choices] = await Promise.all([
    blogGet<PageResponse<Tag>>(`/tags?${new URLSearchParams({ q, page: String(apiPage(query.page)) })}`),
    allTags(),
  ]);
  const pictures = await picturesById(tags.content.map((tag) => tag.page.ogMediaId));
  return (
    <DashboardPage
      title="Tags"
      description="Tags connect posts about the same subject across categories. A few that are used often work better than many."
    >
      <SearchForm q={q} placeholder="Tag name" />
      <TagManager tags={tags.content} choices={choices} pictures={pictures} canUpload={me.features?.blogAdmin === true} />
      {tags.content.length === 0 ? (
        <EmptyState title={q ? "No tags match" : "No tags yet"} body={q ? "Try another word." : "Make the first one with New tag."} />
      ) : null}
      <Pager slice={serverSlice(tags)} label="Pages of tags" href={(page) => withQuery("/dashboard/blog/tags", { q, page })} />
    </DashboardPage>
  );
}
