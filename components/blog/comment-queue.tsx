"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import { areaClass, cardClass, labelClass, Notice, outlineButton, Pill, primaryButton } from "@/components/blog/ui";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { commentActionsAction, editCommentAction, replyCommentAction } from "@/lib/blog/actions";
import { BLOG_TIME_ZONE, dateTime } from "@/lib/blog/format";
import { offline, TRY_AGAIN, type Result } from "@/lib/blog/result";
import type { CommentStatus, ModeratedComment } from "@/lib/blog/types";

const VERB: Record<CommentStatus, string> = {
  APPROVED: "Approve",
  REJECTED: "Reject",
  SPAM: "Spam",
  TRASH: "Delete",
  PENDING: "Back to waiting",
};

const ORDER: CommentStatus[] = ["APPROVED", "REJECTED", "SPAM", "TRASH", "PENDING"];

const MAX_BODY = 3000;

/** What a moderator can do from `status`: everything except staying where it is. */
function choices(status: CommentStatus): CommentStatus[] {
  return ORDER.filter((to) => to !== status);
}

/**
 * The moderation queue. Names and text are shown as plain text, links included, so nothing a reader wrote can be
 * clicked from here by mistake.
 */
export function CommentQueue({
  status,
  comments,
  postLinks,
  empty,
}: {
  status: CommentStatus;
  comments: ModeratedComment[];
  postLinks: Record<string, string>;
  /** Shown when nothing is left. The queue stays on the page, so "1 comment done" stays visible after the last one. */
  empty: ReactNode;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<ModeratedComment | null>(null);
  const [replying, setReplying] = useState<ModeratedComment | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const allSelected = comments.length > 0 && comments.every((comment) => selected.has(comment.id));

  function toggle(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  async function decide(ids: string[], to: CommentStatus) {
    if (ids.length === 0) {
      return;
    }
    setPending(true);
    setProblem(null);
    setDone(null);
    const result = await commentActionsAction(ids, to).catch(offline);
    setPending(false);
    if (!result.ok) {
      setProblem(result.detail ?? TRY_AGAIN);
      return;
    }
    const failed = Object.fromEntries(
      result.data.filter((item) => item.problem).map((item) => [item.id, item.problem as string]),
    );
    const worked = ids.length - Object.keys(failed).length;
    setProblems(failed);
    setSelected(new Set(Object.keys(failed)));
    setDone(worked > 0 ? `${VERB[to]}: ${worked} ${worked === 1 ? "comment" : "comments"} done.` : null);
    router.refresh();
  }

  if (comments.length === 0) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm text-ink-muted empty:hidden">
          {done ?? ""}
        </p>
        {empty}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`flex flex-wrap items-center gap-2 px-4 py-3 ${cardClass}`}>
        <label className="mr-2 flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={(event) => setSelected(event.target.checked ? new Set(comments.map((c) => c.id)) : new Set())}
            className="size-5 accent-brand"
          />
          {selected.size > 0 ? `${selected.size} selected` : "Select all"}
        </label>
        {choices(status).map((to) => (
          <button
            key={to}
            type="button"
            disabled={pending || selected.size === 0}
            onClick={() => void decide([...selected], to)}
            className={to === "APPROVED" ? primaryButton : outlineButton}
          >
            {VERB[to]}
            <span className="sr-only"> selected comments</span>
          </button>
        ))}
      </div>
      <div className="empty:hidden">
        <ProblemAlert detail={problem} />
      </div>
      <p role="status" className="text-sm text-ink-muted empty:hidden">
        {done ?? ""}
      </p>
      <ul className="space-y-3">
        {comments.map((comment) => (
          <li key={comment.id} className={`p-4 ${cardClass}`}>
            <Item
              comment={comment}
              status={status}
              checked={selected.has(comment.id)}
              onCheck={(on) => toggle(comment.id, on)}
              problem={problems[comment.id]}
              disabled={pending}
              postLink={postLinks[comment.postId]}
              onDecide={(to) => void decide([comment.id], to)}
              onEdit={() => setEditing(comment)}
              onReply={() => setReplying(comment)}
            />
          </li>
        ))}
      </ul>
      {editing ? (
        <TextDialog
          eyebrow="Comment"
          title={`Change the comment by ${editing.name}`}
          confirm="Save"
          start={editing.body}
          note={
            editing.status === "APPROVED"
              ? "Readers see the change at once. Fix spelling or remove something; do not change what the person meant."
              : "Fix spelling or remove something; do not change what the person meant."
          }
          action={(body) => editCommentAction(editing.id, editing.version, body)}
          onDone={() => {
            setEditing(null);
            setDone("Saved.");
            router.refresh();
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {replying ? (
        <TextDialog
          eyebrow="Reply as Trivium Sports"
          title={`Reply to ${replying.name}`}
          confirm="Post reply"
          start=""
          note="Your reply appears at once under this comment, signed “Trivium Sports”."
          action={(body) => replyCommentAction(replying.id, body)}
          onDone={() => {
            setReplying(null);
            setDone("Reply posted.");
            router.refresh();
          }}
          onClose={() => setReplying(null)}
        />
      ) : null}
    </div>
  );
}

function Item({
  comment,
  status,
  checked,
  onCheck,
  problem,
  disabled,
  postLink,
  onDecide,
  onEdit,
  onReply,
}: {
  comment: ModeratedComment;
  status: CommentStatus;
  checked: boolean;
  onCheck: (on: boolean) => void;
  problem?: string;
  disabled: boolean;
  postLink?: string;
  onDecide: (to: CommentStatus) => void;
  onEdit: () => void;
  onReply: () => void;
}) {
  const heading = `comment-${comment.id}-by`;
  return (
    <article aria-labelledby={heading} className="flex gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onCheck(event.target.checked)}
        aria-label={`Select the comment by ${comment.name}`}
        className="mt-1 size-5 shrink-0 accent-brand"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p id={heading} className="break-words font-semibold text-ink">
            {comment.name}
          </p>
          {comment.staff ? <Pill tone="border-brand bg-brand/15 text-ink">Team</Pill> : null}
          {comment.emails ? <Pill>Asked for emails</Pill> : null}
          {comment.editedAt ? <Pill>Changed</Pill> : null}
        </div>
        <p className="break-words text-sm text-ink-muted">
          {dateTime(comment.createdAt, BLOG_TIME_ZONE)} · on{" "}
          {postLink ? (
            <Link href={postLink} className="font-medium text-ink underline-offset-4 hover:underline">
              {comment.postTitle || "Untitled"}
            </Link>
          ) : (
            comment.postTitle || "Untitled"
          )}
          {comment.postPath && status === "APPROVED" ? (
            <>
              {" · "}
              <a href={`${comment.postPath}#comment-${comment.id}`} target="_blank" rel="noopener" className="underline">
                See it on the site
              </a>
            </>
          ) : null}
        </p>
        {comment.parent ? (
          <p className="break-words border-l-2 border-line pl-3 text-sm text-ink-muted">
            In reply to <strong className="font-semibold text-ink">{comment.parent.name}</strong>: {comment.parent.body}
            {comment.parent.status !== "APPROVED" ? " (that comment is not public, so this one stays hidden too)" : ""}
          </p>
        ) : null}
        <p className="whitespace-pre-line break-words text-base leading-7 text-ink">{comment.body}</p>
        {comment.denylistHits.length > 0 ? (
          <Notice tone="warn">
            Phrases that may not be on the public site:{" "}
            {[...new Set(comment.denylistHits.map((hit) => `“${hit.phrase}”`))].join(", ")}. Change the text or reject it.
          </Notice>
        ) : null}
        {problem ? <ProblemAlert detail={problem} /> : null}
        <div className="flex flex-wrap gap-2 pt-1">
          {choices(status).map((to) => (
            <button
              key={to}
              type="button"
              disabled={disabled || (to === "APPROVED" && comment.denylistHits.length > 0)}
              onClick={() => onDecide(to)}
              className={to === "APPROVED" ? primaryButton : outlineButton}
            >
              {VERB[to]}
              <span className="sr-only"> the comment by {comment.name}</span>
            </button>
          ))}
          {comment.staff ? null : (
            <button type="button" disabled={disabled} onClick={onEdit} className={outlineButton}>
              Change text<span className="sr-only"> of the comment by {comment.name}</span>
            </button>
          )}
          {status === "APPROVED" && comment.canReply ? (
            <button type="button" disabled={disabled} onClick={onReply} className={outlineButton}>
              Reply<span className="sr-only"> to {comment.name}</span>
            </button>
          ) : null}
        </div>
        {comment.moderatedAt ? (
          <p className="text-xs text-ink-muted">
            Last decision {dateTime(comment.moderatedAt, BLOG_TIME_ZONE)}
            {comment.moderatedBy ? ` by ${comment.moderatedBy}` : ""}
          </p>
        ) : null}
      </div>
    </article>
  );
}

function TextDialog({
  eyebrow,
  title,
  confirm,
  start,
  note,
  action,
  onDone,
  onClose,
}: {
  eyebrow: string;
  title: string;
  confirm: string;
  start: string;
  note: string;
  action: (body: string) => Promise<Result<ModeratedComment>>;
  onDone: () => void;
  onClose: () => void;
}) {
  const [body, setBody] = useState(start);
  const text = body.trim();
  return (
    <ConfirmDialog
      eyebrow={eyebrow}
      title={title}
      confirm={confirm}
      ready={text.length >= 2 && text.length <= MAX_BODY && text !== start.trim()}
      action={() => action(text)}
      onDone={onDone}
      onClose={onClose}
    >
      <p>{note}</p>
      <label className={labelClass}>
        Text
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={7}
          maxLength={MAX_BODY}
          className={areaClass}
        />
      </label>
    </ConfirmDialog>
  );
}
