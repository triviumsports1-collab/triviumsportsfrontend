import { requirePage } from "@/lib/api/server";
import Link from "next/link";
import { inputClass, labelClass, outlineButton, Pill, primaryButton, StatusPill } from "@/components/blog/ui";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { BLOG_TIME_ZONE, dateTime, zoneLabel } from "@/lib/blog/format";
import { blogGet, flatCategories, pageNumber } from "@/lib/blog/server";
import type { Author, Category, PostSummary } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog");

const FILTERS = [
  { key: "", label: "All" },
  { key: "DRAFT", label: "Drafts" },
  { key: "REVIEW", label: "In review" },
  { key: "SCHEDULED", label: "Scheduled" },
  { key: "PUBLISHED", label: "Published" },
  { key: "ARCHIVED", label: "Archived" },
  { key: "TRASH", label: "Trash" },
];

type Query = { status?: string; q?: string; category?: string; author?: string; page?: string };

function address(query: Query, change: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page: undefined, ...change })) {
    if (value) {
      params.set(key, value);
    }
  }
  const text = params.toString();
  return `/dashboard/blog${text ? `?${text}` : ""}`;
}

function when(post: PostSummary): string {
  if (post.deletedAt) {
    return `Deleted ${dateTime(post.deletedAt, BLOG_TIME_ZONE)}`;
  }
  if (post.status === "SCHEDULED" && post.scheduledAt) {
    return `Goes out ${dateTime(post.scheduledAt, BLOG_TIME_ZONE)}`;
  }
  if (post.status === "PUBLISHED" && post.publishedAt) {
    return `Published ${dateTime(post.publishedAt, BLOG_TIME_ZONE)}`;
  }
  return `Changed ${dateTime(post.updatedAt, BLOG_TIME_ZONE)}`;
}

export default async function BlogPostsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/blog");
  const raw = await searchParams;
  const query: Query = {
    status: FILTERS.some((filter) => filter.key === raw.status) ? raw.status : "",
    q: raw.q?.slice(0, 100),
    category: raw.category,
    author: raw.author,
  };
  const params = new URLSearchParams({ size: "20", page: String(pageNumber(raw.page)) });
  for (const [key, value] of Object.entries(query)) {
    if (value) {
      params.set(key, value);
    }
  }
  const [posts, categories, authors] = await Promise.all([
    blogGet<PageResponse<PostSummary>>(`/posts?${params}`),
    blogGet<Category[]>("/categories"),
    blogGet<Author[]>("/authors"),
  ]);
  const filtered = Boolean(query.status || query.q || query.category || query.author);
  return (
    <DashboardPage title="Blog posts">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Posts by status" className="flex flex-wrap gap-1">
          {FILTERS.map((filter) => {
            const active = (query.status ?? "") === filter.key;
            return (
              <Link
                key={filter.key}
                href={address(query, { status: filter.key })}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ${active ? "bg-brand font-semibold text-ink" : "text-ink-muted hover:bg-white hover:text-ink"}`}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/dashboard/blog/posts/new" className={primaryButton}>
          New post
        </Link>
      </div>
      <form action="/dashboard/blog" className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
        {query.status ? <input type="hidden" name="status" value={query.status} /> : null}
        <label className={labelClass}>
          Search titles
          <input type="search" name="q" defaultValue={query.q} maxLength={100} className={inputClass} />
        </label>
        <label className={labelClass}>
          Category
          <select name="category" defaultValue={query.category ?? ""} className={inputClass}>
            <option value="">All</option>
            {flatCategories(categories).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Author
          <select name="author" defaultValue={query.author ?? ""} className={inputClass}>
            <option value="">All</option>
            {authors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.page.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={outlineButton}>
          Filter
        </button>
      </form>
      {posts.content.length === 0 ? (
        <EmptyState
          title={filtered ? "No posts match" : "No posts yet"}
          body={filtered ? "Change the filters to see more." : "Start the first one with New post."}
        />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {posts.content.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
              <div className="min-w-0 max-w-full flex-1">
                <Link
                  href={`/dashboard/blog/posts/${post.id}`}
                  className="inline-flex min-h-11 items-center break-words font-medium text-ink underline-offset-4 hover:underline"
                >
                  {post.title || "Untitled"}
                </Link>
                <p className="break-words text-sm text-ink-muted">
                  {[post.authorName, post.categoryName, when(post), me.features?.blogEdit && !post.mine ? `by ${post.createdBy}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {post.scheduleError ? <p className="text-sm text-red-800">It did not go out: {post.scheduleError}</p> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {post.reviewRequestedAt && post.status === "DRAFT" ? <Pill>Waiting for review</Pill> : null}
                <StatusPill status={post.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pages
        page={posts.page}
        size={posts.size}
        total={posts.totalElements}
        href={(page) => address(query, { page: String(page) })}
      />
      <p className="text-sm text-ink-muted">Times are in {zoneLabel(BLOG_TIME_ZONE)}.</p>
    </DashboardPage>
  );
}
