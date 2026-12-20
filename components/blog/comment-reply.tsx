"use client";

import { commentCopy } from "@/lib/content/blog";

export const REPLY_EVENT = "trivium:blog-reply";
export type ReplyTarget = { id: string; name: string };

/** Asks the comment form on the page to answer this comment. */
export function ReplyButton({ id, name }: ReplyTarget) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent<ReplyTarget>(REPLY_EVENT, { detail: { id, name } }))}
      className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline-offset-4 hover:underline"
    >
      {commentCopy.reply}
      <span className="sr-only"> to {name}</span>
    </button>
  );
}
