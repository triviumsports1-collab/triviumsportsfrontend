import { requirePage } from "@/lib/api/server";
import { TagManager } from "@/components/blog/tag-manager";
import { inputClass, labelClass, outlineButton } from "@/components/blog/ui";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { allTags, blogGet, pageNumber, picturesById } from "@/lib/blog/server";
import type { Tag } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/tags");

export default async function BlogTagsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/blog/tags");
  const query = await searchParams;
  const q = query.q?.slice(0, 100) ?? "";
  const [tags, choices] = await Promise.all([
    blogGet<PageResponse<Tag>>(`/tags?${new URLSearchParams({ q, page: String(pageNumber(query.page)) })}`),
    allTags(),
  ]);
  const pictures = await picturesById(tags.content.map((tag) => tag.page.ogMediaId));
  return (
    <DashboardPage title="Tags">
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Tags connect posts about the same subject across categories. A few that are used often work better than many.
      </p>
      <form action="/dashboard/blog/tags" className="flex max-w-lg items-end gap-2">
        <label className={`${labelClass} flex-1`}>
          Search tags
          <input type="search" name="q" defaultValue={q} maxLength={100} className={inputClass} />
        </label>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      <TagManager tags={tags.content} choices={choices} pictures={pictures} canUpload={me.features?.blogAdmin === true} />
      {tags.content.length === 0 ? (
        <EmptyState title={q ? "No tags match" : "No tags yet"} body={q ? "Try another word." : "Make the first one with New tag."} />
      ) : null}
      <Pages
        page={tags.page}
        size={tags.size}
        total={tags.totalElements}
        href={(page) => `/dashboard/blog/tags?${new URLSearchParams({ q, page: String(page) })}`}
      />
    </DashboardPage>
  );
}
