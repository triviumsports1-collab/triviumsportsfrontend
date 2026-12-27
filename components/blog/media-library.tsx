"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import { MediaImage } from "@/components/blog/media-image";
import { PictureTextDialog } from "@/components/blog/picture-text-dialog";
import { cardClass, outlineButton } from "@/components/blog/ui";
import { useToast } from "@/components/saas/toast";
import { UploadButton } from "@/components/blog/upload-button";
import { deleteMediaAction, updateMediaAction } from "@/lib/blog/actions";
import { fileSize } from "@/lib/blog/format";
import type { MediaItem } from "@/lib/blog/types";

export function MediaLibrary({ items, admin }: { items: MediaItem[]; admin: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [deleting, setDeleting] = useState<MediaItem | null>(null);
  return (
    <>
      {admin ? <UploadButton onUploaded={() => router.refresh()} /> : null}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const name = item.alt ?? item.originalName ?? "this picture";
          return (
            <li key={item.id} className={`overflow-hidden ${cardClass}`}>
              <MediaImage picture={item} alt={item.alt ?? ""} className="aspect-[4/3] w-full bg-canvas object-contain" />
              <div className="space-y-2 p-4">
                <p className="break-words text-sm font-medium text-ink">
                  {item.alt ?? <span className="text-amber-900">No description yet</span>}
                </p>
                <p className="break-all text-xs text-ink-muted">
                  {[item.originalName, `${item.width} × ${item.height}`, fileSize(item.byteSize)].filter(Boolean).join(" · ")}
                </p>
                {admin ? (
                  <div className="flex gap-2">
                    <button type="button" className={outlineButton} aria-label={`Edit ${name}`} onClick={() => setEditing(item)}>
                      Edit
                    </button>
                    <button type="button" className={outlineButton} aria-label={`Delete ${name}`} onClick={() => setDeleting(item)}>
                      Delete
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {editing ? (
        <PictureTextDialog
          eyebrow="Picture library"
          picture={editing}
          note="Posts that already use the picture keep their own text."
          onClose={() => setEditing(null)}
          onSave={(text) => updateMediaAction(editing.id, text)}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          eyebrow="Picture library"
          title="Delete this picture?"
          confirm="Delete"
          action={() => deleteMediaAction(deleting.id)}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setDeleting(null);
            toast("Picture deleted.");
            router.refresh();
          }}
        >
          <p>This cannot be undone. A picture that is used somewhere cannot be deleted until it is replaced there.</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
