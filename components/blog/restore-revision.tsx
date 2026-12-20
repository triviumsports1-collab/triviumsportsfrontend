"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import { primaryButton } from "@/components/blog/ui";
import { restoreRevisionAction } from "@/lib/blog/actions";

export function RestoreRevision({ postId, version, revision }: { postId: string; version: number; revision: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={primaryButton} onClick={() => setOpen(true)}>
        Use this version
      </button>
      {open ? (
        <ConfirmDialog
          eyebrow={`Version ${revision}`}
          title="Use this version again?"
          confirm="Use this version"
          action={() => restoreRevisionAction(postId, revision, version)}
          onClose={() => setOpen(false)}
          onDone={() => router.push(`/dashboard/blog/posts/${postId}`)}
        >
          <p>It becomes the newest version. The one you have now stays in the list. If the post is public, readers see the change at once.</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
