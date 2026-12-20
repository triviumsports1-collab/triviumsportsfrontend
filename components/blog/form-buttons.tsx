"use client";

import { outlineButton, primaryButton } from "@/components/blog/ui";

export function FormButtons({ pending, onClose }: { pending: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 pt-1">
      <button type="button" className={outlineButton} onClick={onClose}>
        Cancel
      </button>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
