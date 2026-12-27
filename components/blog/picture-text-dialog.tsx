"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { FormButtons } from "@/components/blog/form-buttons";
import { MediaImage } from "@/components/blog/media-image";
import { areaClass, Field, inputClass } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { headline, shortErrors } from "@/lib/blog/field-errors";
import { offline, type Failure, type Result } from "@/lib/blog/result";

/** The description and caption of a picture, in the library or in the gallery. */
export function PictureTextDialog({
  eyebrow,
  picture,
  note,
  altRequired = false,
  onSave,
  onClose,
}: {
  eyebrow: string;
  picture: { path: string; width: number; height: number; alt: string | null; caption: string | null };
  note?: string;
  altRequired?: boolean;
  onSave: (text: { alt: string; caption: string | null }) => Promise<Result<unknown>>;
  onClose: () => void;
}) {
  const router = useRouter();
  const ids = useId();
  const [alt, setAlt] = useState(picture.alt ?? "");
  const [caption, setCaption] = useState(picture.caption ?? "");
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  const errors = shortErrors(problem);

  async function save() {
    setPending(true);
    setProblem(null);
    const result = await onSave({ alt: alt.trim(), caption: caption.trim() || null }).catch(offline);
    setPending(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    onClose();
    toast("Picture text saved.");
    router.refresh();
  }

  return (
    <Modal eyebrow={eyebrow} title="Picture text" onClose={onClose}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <MediaImage picture={picture} alt="" className="max-h-56 w-full rounded-xl bg-canvas object-contain" />
        <ProblemAlert detail={headline(problem)} />
        <Field
          id={`${ids}-alt`}
          label="Description"
          error={errors.alt}
          hint="Say what the picture shows, for people who cannot see it."
        >
          <input
            id={`${ids}-alt`}
            value={alt}
            required={altRequired}
            maxLength={255}
            onChange={(event) => setAlt(event.target.value)}
            aria-describedby={`${ids}-alt-note`}
            className={inputClass}
          />
        </Field>
        <Field id={`${ids}-caption`} label="Caption (optional)" error={errors.caption} hint={note ?? "Shown under the picture."}>
          <textarea
            id={`${ids}-caption`}
            rows={2}
            value={caption}
            maxLength={500}
            onChange={(event) => setCaption(event.target.value)}
            aria-describedby={`${ids}-caption-note`}
            className={areaClass}
          />
        </Field>
        <FormButtons pending={pending} onClose={onClose} />
      </form>
    </Modal>
  );
}
