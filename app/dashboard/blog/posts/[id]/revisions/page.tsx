import { requirePage } from "@/lib/api/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DocView } from "@/components/blog/doc-view";
import { RestoreRevision } from "@/components/blog/restore-revision";
import { cardClass, Notice, outlineButton } from "@/components/blog/ui";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Pages } from "@/components/saas/invitation-list";
import { ApiProblemError } from "@/lib/api/problem";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { dateTime, STATUS_LABEL } from "@/lib/blog/format";
import { changedParts } from "@/lib/blog/post-form";
import { blogGet, pageNumber } from "@/lib/blog/server";
import type { HistoryEntry, Post, Revision } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/posts/[id]/revisions");

const ACTIONS: Record<string, string> = {
  BLOG_POST_CREATE: "Created",
  BLOG_POST_UPDATE: "Saved",
};

function actionLabel(action: string): string {
  const text = action.replace(/^BLOG_(POST_)?/, "").replaceAll("_", " ").toLowerCase();
  return ACTIONS[action] ?? text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function RevisionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ n?: string; page?: string }>;
}) {
  const me = await requirePage("/dashboard/blog/posts/[id]/revisions");
  const id = encodeURIComponent((await params).id);
  const query = await searchParams;
  const number = Number.parseInt(query.n ?? "", 10) || null;
  const page = pageNumber(query.page);
  const [post, list, shown, history] = await Promise.all([
    blogGet<Post>(`/posts/${id}`),
    blogGet<PageResponse<Revision>>(`/posts/${id}/revisions?page=${page}`),
    number ? blogGet<Revision>(`/posts/${id}/revisions/${number}`) : null,
    me.features?.blogEdit ? blogGet<HistoryEntry[]>(`/posts/${id}/history`) : null,
  ]).catch((error: unknown) => {
    if (error instanceof ApiProblemError && [400, 403, 404].includes(error.status)) {
      notFound();
    }
    throw error;
  });
  const base = `/dashboard/blog/posts/${id}/revisions`;
  const changed = shown?.post ? changedParts(shown.post, post.post) : [];
  return (
    <DashboardPage title="Versions">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/dashboard/blog/posts/${id}`} className={outlineButton}>
          Back to the post
        </Link>
        <p className="break-words font-medium text-ink">{post.post.title || "Untitled"}</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-3">
          <ol className={`divide-y divide-line overflow-hidden ${cardClass}`}>
            {list.content.map((row) => (
              <li key={row.revisionNo}>
                <Link
                  href={`${base}?n=${row.revisionNo}&page=${page}`}
                  aria-current={row.revisionNo === number ? "true" : undefined}
                  className={`block px-4 py-3 text-sm hover:bg-canvas ${row.revisionNo === number ? "bg-canvas" : ""}`}
                >
                  <span className="font-medium text-ink">
                    Version {row.revisionNo} · {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                  <span className="block break-words text-ink-muted">
                    {dateTime(row.savedAt, post.timeZone)} · {row.savedBy}
                  </span>
                  {row.note ? <span className="block break-words text-ink">{row.note}</span> : null}
                </Link>
              </li>
            ))}
          </ol>
          <Pages page={list.page} size={list.size} total={list.totalElements} href={(next) => `${base}?page=${next}`} />
        </div>
        {shown?.post ? (
          <section aria-labelledby="shown" className={`space-y-4 p-4 sm:p-6 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="shown" className="text-lg font-semibold text-ink">
                Version {shown.revisionNo}
              </h2>
              {post.actions.includes("save") && changed.length > 0 ? (
                <RestoreRevision postId={post.id} version={post.version} revision={shown.revisionNo} />
              ) : null}
            </div>
            <Notice>
              {changed.length === 0 ? "Same as the post now." : `Different from the post now: ${changed.join(", ").toLowerCase()}.`}
            </Notice>
            <p className="break-words text-2xl font-semibold text-ink">{shown.post.title || "Untitled"}</p>
            {shown.post.excerpt ? <p className="break-words text-ink-muted">{shown.post.excerpt}</p> : null}
            <DocView doc={shown.post.content} />
          </section>
        ) : (
          <p className="text-sm text-ink-muted">Choose a version to read it. Every save makes one.</p>
        )}
      </div>
      {history && history.length > 0 ? (
        <details className={`px-4 py-2 ${cardClass}`}>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink">What happened to this post</summary>
          <ul className="space-y-1 pb-3 text-sm text-ink">
            {history.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="break-words">
                {actionLabel(entry.action)}
                <span className="text-ink-muted">
                  {" "}
                  · {dateTime(entry.at, post.timeZone)} · {entry.actor ?? "Deleted account"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </DashboardPage>
  );
}
