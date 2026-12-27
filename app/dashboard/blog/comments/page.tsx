import { requirePage } from "@/lib/api/server";
import Link from "next/link";
import { CommentQueue } from "@/components/blog/comment-queue";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { Pager } from "@/components/saas/pager";
import { SearchForm } from "@/components/saas/search-form";
import { pageMetadata } from "@/lib/auth/access";
import { BLOG_TIME_ZONE, zoneLabel } from "@/lib/blog/format";
import { blogGet } from "@/lib/blog/server";
import type { CommentQueue as Queue, CommentStatus } from "@/lib/blog/types";
import { apiPage, serverSlice } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/blog/comments");

const TABS: { key: CommentStatus; label: string }[] = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SPAM", label: "Spam" },
  { key: "TRASH", label: "Trash" },
];

const EMPTY: Record<CommentStatus, string> = {
  PENDING: "Nothing is waiting. New comments show up here before anyone else sees them.",
  APPROVED: "No approved comments yet.",
  REJECTED: "No rejected comments.",
  SPAM: "No spam.",
  TRASH: "Trash is empty. Deleted comments and spam go for good after 30 days.",
};

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Query = { status?: string; q?: string; postId?: string; page?: string };

function address(query: Query, change: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page: undefined, ...change })) {
    if (value) {
      params.set(key, value);
    }
  }
  const text = params.toString();
  return `/dashboard/blog/comments${text ? `?${text}` : ""}`;
}

export default async function BlogCommentsPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requirePage("/dashboard/blog/comments");
  const raw = await searchParams;
  const status = TABS.find((tab) => tab.key === raw.status)?.key ?? "PENDING";
  const query: Query = {
    status: status === "PENDING" ? undefined : status,
    q: raw.q?.trim().slice(0, 100) || undefined,
    postId: raw.postId && ID.test(raw.postId) ? raw.postId : undefined,
  };
  const params = new URLSearchParams({ status, size: "20", page: String(apiPage(raw.page)) });
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.postId) {
    params.set("postId", query.postId);
  }
  const queue = await blogGet<Queue>(`/comments?${params}`);
  const postTitle = query.postId ? queue.content[0]?.postTitle : undefined;
  return (
    <DashboardPage
      title="Blog comments"
      description="Every comment waits here until someone approves it. Readers only see approved comments. Text with phrases that may not be on the public site cannot be approved until it is changed."
    >
      <FilterLinks
        label="Comments by status"
        links={TABS.map((tab) => ({
          href: address({ ...query, status: undefined }, { status: tab.key === "PENDING" ? undefined : tab.key }),
          label: tab.label,
          count: queue.counts[tab.key] ?? 0,
          active: tab.key === status,
        }))}
      />
      <SearchForm q={query.q ?? ""} placeholder="Name, words in the comment, or an exact email" keep={{ status: query.status, postId: query.postId }} />
      {query.postId ? (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink">
          <span>
            Only comments on <strong>{postTitle ?? "one post"}</strong>
          </span>
          <Link href={address(query, { postId: undefined })} className="inline-flex min-h-11 items-center font-semibold underline">
            Show all posts
          </Link>
        </p>
      ) : null}
      <CommentQueue
        key={`${status}:${queue.page}:${query.q ?? ""}:${query.postId ?? ""}`}
        status={status}
        comments={queue.content}
        postLinks={Object.fromEntries(
          queue.content.map((comment) => [comment.postId, address({ status: query.status }, { postId: comment.postId })]),
        )}
        empty={
          <EmptyState
            title={query.q || query.postId ? "No comments match" : "No comments here"}
            body={query.q || query.postId ? "Change the search to see more." : EMPTY[status]}
          />
        }
      />
      <Pager slice={serverSlice(queue)} label="Pages of comments" href={(page) => address(query, { page: String(page) })} />
      <p className="text-sm text-ink-muted">Times are in {zoneLabel(BLOG_TIME_ZONE)}.</p>
    </DashboardPage>
  );
}
