"use client";

import { useRef, useState } from "react";
import { primaryButton } from "@/components/blog/ui";
import type { MediaItem } from "@/lib/blog/types";
import { PICTURE_TYPES, uploadPicture } from "@/lib/blog/upload";

/** Admins only; the API refuses everyone else. */
export function UploadButton({ onUploaded }: { onUploaded: (items: MediaItem[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  async function upload(files: File[]) {
    const done: MediaItem[] = [];
    const failed: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${files.length}…`);
      const result = await uploadPicture(file);
      if (!result.ok) {
        failed.push(result.detail ?? `${file.name} could not be uploaded.`);
        continue;
      }
      if (result.data.duplicateOfId) {
        failed.push(`${file.name} was already in the library, so it is there twice now. You can delete one.`);
      }
      done.push(result.data);
    }
    setProblems(failed);
    setProgress(null);
    if (done.length > 0) {
      onUploaded(done);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        multiple
        accept={PICTURE_TYPES.join(",")}
        className="hidden"
        aria-label="Pictures to upload"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) {
            void upload(files);
          }
        }}
      />
      <button type="button" className={primaryButton} disabled={progress !== null} onClick={() => input.current?.click()}>
        {progress ?? "Upload pictures"}
      </button>
      <p className="text-sm text-ink-muted">
        JPEG or PNG, up to 10 MB. Only upload pictures we may publish. For anyone under 18, a parent or guardian has to agree.
      </p>
      <div role="status">
        {problems.length > 0 ? (
          <ul className="list-disc rounded-xl border border-amber-300 bg-amber-50 py-3 pl-8 pr-4 text-sm text-ink">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
