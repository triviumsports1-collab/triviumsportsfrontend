import { CommentForm } from "@/components/blog/comment-form";
import { ReplyButton } from "@/components/blog/comment-reply";
import { CommentText } from "@/components/blog/comment-text";
import { DateText } from "@/components/blog/public-parts";
import { commentCopy } from "@/lib/content/blog";
import type { PublicComment, PublicComments } from "@/lib/blog/types";

function CommentList({ comments, nested }: { comments: PublicComment[]; nested?: boolean }) {
  return (
    <ol className={nested ? "mt-4 space-y-4 border-l-2 border-line pl-4 sm:pl-6" : "mt-6 space-y-6"}>
      {comments.map((comment) => (
        <li key={comment.id}>
          <article id={`comment-${comment.id}`} className="scroll-mt-24">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="break-words font-semibold text-ink">{comment.name}</p>
              {comment.staff ? (
                <span className="rounded-full border border-brand bg-brand/15 px-2.5 py-0.5 text-xs font-semibold text-ink">
                  {commentCopy.teamBadge}
                </span>
              ) : null}
              <p className="text-sm text-ink-muted">
                <a href={`#comment-${comment.id}`} className="hover:underline">
                  <DateText iso={comment.createdAt} />
                </a>
              </p>
            </header>
            <div className="mt-2">
              <CommentText text={comment.body} />
            </div>
            {comment.canReply ? <ReplyButton id={comment.id} name={comment.name} /> : null}
          </article>
          {comment.replies.length > 0 ? <CommentList comments={comment.replies} nested /> : null}
        </li>
      ))}
    </ol>
  );
}

/** Approved comments, made on the server with the page, and the form for a new one. */
export function CommentSection({ slug, data }: { slug: string; data: PublicComments }) {
  return (
    <section aria-labelledby="comments" className="border-t border-line">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
        <h2 id="comments" className="text-2xl font-semibold tracking-tight text-ink">
          {commentCopy.heading}
          {data.total > 0 ? <span className="text-ink-muted"> ({data.total})</span> : null}
        </h2>
        {data.comments.length > 0 ? (
          <CommentList comments={data.comments} />
        ) : (
          <p className="mt-3 text-base text-ink-muted">{commentCopy.none}</p>
        )}
        <CommentForm slug={slug} />
      </div>
    </section>
  );
}
