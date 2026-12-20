"use client";

import Link from "next/link";
import { outlineButton, primaryButton } from "@/components/blog/ui";
import type { Post } from "@/lib/blog/types";

export type PostDialog = "publish" | "schedule" | "unpublish" | "archive" | "delete" | "review" | "restore";

/** What this person may do with the post now. The API decides and sends the list. */
export function PostActions({
  post,
  busy,
  mustChoose,
  onSave,
  onPreview,
  onPrepare,
  onDialog,
}: {
  post: Post;
  busy: string | null;
  /** Two versions of the text are waiting for a decision. */
  mustChoose: boolean;
  onSave: () => void;
  onPreview: () => void;
  onPrepare: (next: "publish" | "schedule") => void;
  onDialog: (dialog: PostDialog) => void;
}) {
  const can = (action: Post["actions"][number]) => post.actions.includes(action);
  const waiting = busy !== null;
  const scheduled = post.status === "SCHEDULED";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {can("save") ? (
        <button type="button" className={primaryButton} disabled={waiting || mustChoose} onClick={onSave}>
          {busy === "save" ? "Saving…" : post.status === "PUBLISHED" ? "Update" : post.status === "DRAFT" ? "Save draft" : "Save"}
        </button>
      ) : null}
      {can("publish") ? (
        <button type="button" className={outlineButton} disabled={waiting || mustChoose} onClick={() => onPrepare("publish")}>
          Publish
        </button>
      ) : null}
      {can("schedule") ? (
        <button type="button" className={outlineButton} disabled={waiting || mustChoose} onClick={() => onPrepare("schedule")}>
          {scheduled ? "Change time" : "Schedule"}
        </button>
      ) : null}
      {can("requestReview") && !can("publish") ? (
        <button type="button" className={outlineButton} disabled={waiting || mustChoose} onClick={() => onDialog("review")}>
          {post.reviewRequestedAt ? "Withdraw from review" : "Ask for review"}
        </button>
      ) : null}
      {can("restore") ? (
        <button type="button" className={primaryButton} disabled={waiting} onClick={() => onDialog("restore")}>
          Restore
        </button>
      ) : null}
      {post.deletedAt ? null : (
        <button type="button" className={outlineButton} disabled={waiting} onClick={onPreview}>
          {busy === "preview" ? "Opening…" : "Preview"}
          <span className="sr-only"> (opens a new tab)</span>
        </button>
      )}
      <Link href={`/dashboard/blog/posts/${post.id}/revisions`} className={outlineButton}>
        Versions
      </Link>
      {can("unpublish") ? (
        <button type="button" className={outlineButton} disabled={waiting} onClick={() => onDialog("unpublish")}>
          {scheduled ? "Cancel schedule" : "Unpublish"}
        </button>
      ) : null}
      {can("archive") ? (
        <button type="button" className={outlineButton} disabled={waiting} onClick={() => onDialog("archive")}>
          Archive
        </button>
      ) : null}
      {can("delete") ? (
        <button type="button" className={outlineButton} disabled={waiting} onClick={() => onDialog("delete")}>
          Delete
        </button>
      ) : null}
    </div>
  );
}
