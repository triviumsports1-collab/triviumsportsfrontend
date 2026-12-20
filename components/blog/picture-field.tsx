"use client";

import { useState } from "react";
import { MediaImage } from "@/components/blog/media-image";
import { MediaPicker } from "@/components/blog/media-picker";
import { labelClass, outlineButton } from "@/components/blog/ui";
import type { MediaItem } from "@/lib/blog/types";

/** One picture from the library. */
export function PictureField({
  label,
  hint,
  error,
  picture,
  canUpload,
  disabled = false,
  onChange,
}: {
  label: string;
  hint?: string;
  error?: string;
  picture: MediaItem | null;
  canUpload: boolean;
  disabled?: boolean;
  onChange: (picture: MediaItem | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div role="group" aria-label={label}>
      <p className={labelClass}>{label}</p>
      {picture ? (
        <div className="mt-1 max-w-xs overflow-hidden rounded-xl border border-line bg-canvas">
          <MediaImage picture={picture} alt={picture.alt ?? ""} className="max-h-48 w-full object-contain" />
          <p className="px-3 py-2 text-xs text-ink-muted">
            {picture.width} × {picture.height}
          </p>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          className={outlineButton}
          aria-label={`${picture ? "Change" : "Choose"}: ${label}`}
          onClick={() => setOpen(true)}
        >
          {picture ? "Change" : "Choose"}
        </button>
        {picture ? (
          <button
            type="button"
            disabled={disabled}
            className={outlineButton}
            aria-label={`Remove: ${label}`}
            onClick={() => onChange(null)}
          >
            Remove
          </button>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-sm text-red-800">{error}</p> : hint ? <p className="mt-1 text-sm text-ink-muted">{hint}</p> : null}
      {open ? (
        <MediaPicker
          title={label}
          canUpload={canUpload}
          onClose={() => setOpen(false)}
          onPick={(items) => {
            setOpen(false);
            onChange(items[0] ?? null);
          }}
        />
      ) : null}
    </div>
  );
}
