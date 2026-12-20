"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import { MediaImage } from "@/components/blog/media-image";
import { MediaPicker } from "@/components/blog/media-picker";
import { PictureTextDialog } from "@/components/blog/picture-text-dialog";
import { SortableList } from "@/components/blog/sortable-list";
import { outlineButton, primaryButton } from "@/components/blog/ui";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { addToGalleryAction, orderGalleryAction, removeFromGalleryAction, updateGalleryAction } from "@/lib/blog/actions";
import { headline } from "@/lib/blog/field-errors";
import { offline } from "@/lib/blog/result";
import type { GalleryItem, MediaItem } from "@/lib/blog/types";

export function GalleryManager({ items }: { items: GalleryItem[] }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [removing, setRemoving] = useState<GalleryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [order, setOrder] = useState<string[] | null>(null);
  const shown = order ? [...items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) : items;

  async function add(pictures: MediaItem[]) {
    setPicking(false);
    setBusy(true);
    const failed: string[] = [];
    for (const picture of pictures) {
      const result = await addToGalleryAction(picture.id).catch(offline);
      if (!result.ok) {
        failed.push(`${picture.alt ?? picture.originalName ?? "A picture"}: ${headline(result)}`);
      }
    }
    setProblems(failed);
    setBusy(false);
    router.refresh();
  }

  async function reorder(ids: string[]) {
    setOrder(ids);
    setBusy(true);
    const result = await orderGalleryAction(ids).catch(offline);
    setProblems(result.ok ? [] : [headline(result) ?? ""]);
    setOrder(null);
    setBusy(false);
    router.refresh();
  }

  return (
    <>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Pictures for the gallery page, in the order visitors will see them. The page is not public yet. Only add pictures we may
        publish; for anyone under 18, a parent or guardian has to agree.
      </p>
      <button type="button" className={primaryButton} disabled={busy} onClick={() => setPicking(true)}>
        Add pictures
      </button>
      {problems.length > 0 ? (
        <ProblemAlert fieldErrors={Object.fromEntries(problems.map((problem, index) => [String(index), problem]))} />
      ) : null}
      <SortableList items={shown} name={(item) => item.alt} disabled={busy} onReorder={(ids) => void reorder(ids)}>
        {(item) => (
          <div className="flex flex-wrap items-center gap-3">
            <MediaImage picture={item} alt="" className="h-20 w-28 shrink-0 rounded-xl bg-canvas object-cover" />
            <div className="min-w-40 flex-1">
              <p className="break-words font-medium text-ink">{item.alt}</p>
              {item.caption ? <p className="break-words text-sm text-ink-muted">{item.caption}</p> : null}
            </div>
            <div className="flex gap-2">
              <button type="button" className={outlineButton} aria-label={`Edit ${item.alt}`} onClick={() => setEditing(item)}>
                Edit
              </button>
              <button type="button" className={outlineButton} aria-label={`Remove ${item.alt}`} onClick={() => setRemoving(item)}>
                Remove
              </button>
            </div>
          </div>
        )}
      </SortableList>
      {picking ? (
        <MediaPicker
          title="Add pictures to the gallery"
          canUpload
          multiple
          onClose={() => setPicking(false)}
          onPick={(pictures) => void add(pictures)}
        />
      ) : null}
      {editing ? (
        <PictureTextDialog
          eyebrow="Gallery"
          picture={editing}
          altRequired
          onClose={() => setEditing(null)}
          onSave={(text) => updateGalleryAction(editing.id, text)}
        />
      ) : null}
      {removing ? (
        <ConfirmDialog
          eyebrow="Gallery"
          title="Remove this picture?"
          confirm="Remove"
          action={() => removeFromGalleryAction(removing.id)}
          onClose={() => setRemoving(null)}
          onDone={() => {
            setRemoving(null);
            router.refresh();
          }}
        >
          <p>It leaves the gallery and stays in the picture library.</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
