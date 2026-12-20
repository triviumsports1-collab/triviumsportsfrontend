"use client";

import { useEffect, useState } from "react";
import { MediaImage } from "@/components/blog/media-image";
import { inputClass, labelClass, outlineButton, primaryButton } from "@/components/blog/ui";
import { UploadButton } from "@/components/blog/upload-button";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { PageResponse } from "@/lib/api/types";
import { listMediaAction } from "@/lib/blog/actions";
import { offline, type Result } from "@/lib/blog/result";
import type { MediaItem } from "@/lib/blog/types";

/** Choose from the library. Admins can also upload here. */
export function MediaPicker({
  title = "Choose a picture",
  canUpload,
  multiple = false,
  onPick,
  onClose,
}: {
  title?: string;
  canUpload: boolean;
  multiple?: boolean;
  onPick: (items: MediaItem[]) => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState({ query: "", page: 0, round: 0 });
  const [found, setFound] = useState<Result<PageResponse<MediaItem>> | null>(null);
  const [chosen, setChosen] = useState<MediaItem[]>([]);

  useEffect(() => {
    let current = true;
    void listMediaAction(search.query, search.page)
      .catch(offline)
      .then((result) => {
        if (current) {
          setFound(result);
        }
      });
    return () => {
      current = false;
    };
  }, [search]);

  function toggle(item: MediaItem) {
    if (!multiple) {
      onPick([item]);
      return;
    }
    setChosen((rows) => (rows.some((row) => row.id === item.id) ? rows.filter((row) => row.id !== item.id) : [...rows, item]));
  }

  const page = found?.ok ? found.data : null;
  return (
    <Modal eyebrow="Picture library" title={title} onClose={onClose} wide>
      <form
        className="mt-4 flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setSearch((old) => ({ query: typed.trim(), page: 0, round: old.round + 1 }));
        }}
      >
        <label className={`${labelClass} min-w-48 flex-1`}>
          Search pictures
          <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} className={inputClass} />
        </label>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      {canUpload ? (
        <div className="mt-4">
          <UploadButton
            onUploaded={(items) => {
              setTyped("");
              setSearch((old) => ({ query: "", page: 0, round: old.round + 1 }));
              if (multiple) {
                setChosen((rows) => [...rows, ...items]);
              }
            }}
          />
        </div>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">An admin adds new pictures to the library.</p>
      )}
      <div className="mt-4" aria-busy={found === null}>
        {found === null ? <p className="text-sm text-ink-muted">Loading pictures…</p> : null}
        {found && !found.ok ? <ProblemAlert detail={found.detail} /> : null}
        {page && page.content.length === 0 ? <p className="text-sm text-ink-muted">No pictures found.</p> : null}
        {page ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {page.content.map((item) => {
              const on = chosen.some((row) => row.id === item.id);
              const label = item.alt ?? item.originalName ?? "Picture without a description";
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={multiple ? on : undefined}
                    onClick={() => toggle(item)}
                    className={`block w-full overflow-hidden rounded-xl border bg-canvas text-left ${on ? "border-brand-deep ring-2 ring-brand" : "border-line hover:border-brand"}`}
                  >
                    <MediaImage picture={item} alt="" className="aspect-[4/3] w-full object-cover" />
                    <span className="block truncate px-2 pt-2 text-sm font-medium text-ink">{label}</span>
                    <span className="block px-2 pb-2 text-xs text-ink-muted">
                      {item.width} × {item.height}
                      {on ? " · Chosen" : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {page && search.page > 0 ? (
          <button type="button" className={outlineButton} onClick={() => setSearch((old) => ({ ...old, page: old.page - 1 }))}>
            Newer
          </button>
        ) : null}
        {page && (page.page + 1) * page.size < page.totalElements ? (
          <button type="button" className={outlineButton} onClick={() => setSearch((old) => ({ ...old, page: old.page + 1 }))}>
            Older
          </button>
        ) : null}
        <button type="button" className={outlineButton} onClick={onClose}>
          Cancel
        </button>
        {multiple ? (
          <button type="button" className={primaryButton} disabled={chosen.length === 0} onClick={() => onPick(chosen)}>
            {chosen.length === 0 ? "Add pictures" : chosen.length === 1 ? "Add 1 picture" : `Add ${chosen.length} pictures`}
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
