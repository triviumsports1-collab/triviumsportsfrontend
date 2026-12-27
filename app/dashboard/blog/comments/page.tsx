import { requirePage } from "@/lib/api/server";
import Link from "next/link";
import { CommentQueue } from "@/components/blog/comment-queue";
import { inputClass, labelClass, outlineButton } from "@/components/blog/ui";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import { pageMetadata } from "@/lib/auth/access";
import { BLOG_TIME_ZONE, zoneLabel } from "@/lib/blog/format";
import { blogGet, pageNumber } from "@/lib/blog/server";
import type { CommentQueue as Queue, CommentStatus } from "@/lib/blog/types";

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
  const params = new URLSearchParams({ status, size: "20", page: String(pageNumber(raw.page)) });
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.postId) {
    params.set("postId", query.postId);
  }
  const queue = await blogGet<Queue>(`/comments?${params}`);
  const postTitle = query.postId ? queue.content[0]?.postTitle : undefined;
  return (
    <DashboardPage title="Blog comments">
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Every comment waits here until someone approves it. Readers only see approved comments. Text with phrases that may not
        be on the public site cannot be approved until it is changed.
      </p>
      <nav aria-label="Comments by status" className="flex flex-wrap gap-1">
        {TABS.map((tab) => {
          const active = tab.key === status;
          const count = queue.counts[tab.key] ?? 0;
          return (
            <Link
              key={tab.key}
              href={address({ ...query, status: undefined }, { status: tab.key === "PENDING" ? undefined : tab.key })}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ${active ? "bg-brand font-semibold text-ink" : "text-ink-muted hover:bg-white hover:text-ink"}`}
            >
              {tab.label}
              <span className={`rounded-full px-2 text-xs ${active ? "bg-white/70" : "bg-white"}`}>{count}</span>
            </Link>
          );
        })}
      </nav>
      <form action="/dashboard/blog/comments" className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
        {query.status ? <input type="hidden" name="status" value={query.status} /> : null}
        {query.postId ? <input type="hidden" name="postId" value={query.postId} /> : null}
        <label className={labelClass}>
          Search names, text or an exact email
          <input type="search" name="q" defaultValue={query.q} maxLength={100} className={inputClass} />
        </label>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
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
      <Pages
        page={queue.page}
        size={queue.size}
        total={queue.totalElements}
        href={(page) => address(query, { page: String(page) })}
      />
      <p className="text-sm text-ink-muted">Times are in {zoneLabel(BLOG_TIME_ZONE)}.</p>
    </DashboardPage>
  );
}
