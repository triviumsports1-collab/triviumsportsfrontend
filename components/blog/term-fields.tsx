"use client";

import { useId, useState } from "react";
import { PictureField } from "@/components/blog/picture-field";
import { areaClass, Field, inputClass } from "@/components/blog/ui";
import { checkSlugAction } from "@/lib/blog/actions";
import { DESCRIPTION_MAX, lengthHint, TITLE_MAX } from "@/lib/blog/seo-hints";
import type { MediaItem, SlugCheck, TermInput } from "@/lib/blog/types";

export const EMPTY_TERM: TermInput = {
  name: "",
  slug: null,
  intro: null,
  seoTitle: null,
  metaDescription: null,
  ogMediaId: null,
  robotsIndex: true,
};

/** The fields categories, tags and authors share. */
export function TermFields({
  type,
  id,
  value,
  picture,
  canUpload,
  errors,
  introLabel,
  onChange,
}: {
  type: "category" | "tag" | "author";
  /** Null while it is new. */
  id: string | null;
  value: TermInput;
  picture: MediaItem | null;
  canUpload: boolean;
  errors: Record<string, string>;
  introLabel: string;
  onChange: (patch: Partial<TermInput>, picture?: MediaItem | null) => void;
}) {
  const ids = useId();
  const [slugCheck, setSlugCheck] = useState<SlugCheck | null>(null);
  const text = (field: keyof TermInput) => (event: { target: { value: string } }) => onChange({ [field]: event.target.value });

  async function checkSlug() {
    const typed = value.slug?.trim() || value.name.trim();
    if (!typed) {
      setSlugCheck(null);
      return;
    }
    const result = await checkSlugAction(type, typed, id).catch(() => null);
    setSlugCheck(result?.ok ? result.data : null);
  }

  const slugNote = slugCheck
    ? slugCheck.available
      ? `Address: /blog/${type}/${slugCheck.slug}`
      : `${slugCheck.reason}.${slugCheck.suggestion ? ` Free: ${slugCheck.suggestion}` : ""}`
    : id
      ? "If you change it, the old address sends visitors to the new one."
      : "Leave empty to make it from the name.";

  return (
    <div className="space-y-4">
      <Field id={`${ids}-name`} label="Name" error={errors.name}>
        <input
          id={`${ids}-name`}
          value={value.name}
          required
          maxLength={120}
          onChange={text("name")}
          onBlur={() => void checkSlug()}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${ids}-name-note` : undefined}
          className={inputClass}
        />
      </Field>
      <Field
        id={`${ids}-slug`}
        label="Address"
        error={errors.slug ?? (slugCheck && !slugCheck.available ? slugNote : undefined)}
        hint={slugNote}
      >
        <input
          id={`${ids}-slug`}
          value={value.slug ?? ""}
          maxLength={100}
          autoCapitalize="none"
          spellCheck={false}
          onChange={text("slug")}
          onBlur={() => void checkSlug()}
          aria-describedby={`${ids}-slug-note`}
          className={inputClass}
        />
      </Field>
      <Field id={`${ids}-intro`} label={introLabel} error={errors.intro} hint="Shown at the top of the page.">
        <textarea
          id={`${ids}-intro`}
          rows={4}
          value={value.intro ?? ""}
          maxLength={5000}
          onChange={text("intro")}
          aria-describedby={`${ids}-intro-note`}
          className={areaClass}
        />
      </Field>
      <details className="rounded-xl border border-line bg-canvas px-4 py-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-ink">Search and sharing</summary>
        <div className="space-y-4 pb-3 pt-1">
          <Field
            id={`${ids}-title`}
            label="Title for search engines"
            error={errors.seoTitle}
            hint={value.seoTitle ? lengthHint(value.seoTitle.length, 30, TITLE_MAX).text : "Leave empty to use the name."}
          >
            <input
              id={`${ids}-title`}
              value={value.seoTitle ?? ""}
              maxLength={TITLE_MAX}
              onChange={text("seoTitle")}
              aria-describedby={`${ids}-title-note`}
              className={inputClass}
            />
          </Field>
          <Field
            id={`${ids}-description`}
            label="Description for search engines"
            error={errors.metaDescription}
            hint={lengthHint((value.metaDescription ?? "").length, 120, DESCRIPTION_MAX).text}
          >
            <textarea
              id={`${ids}-description`}
              rows={3}
              value={value.metaDescription ?? ""}
              maxLength={DESCRIPTION_MAX}
              onChange={text("metaDescription")}
              aria-describedby={`${ids}-description-note`}
              className={areaClass}
            />
          </Field>
          <PictureField
            label="Picture for sharing"
            picture={picture}
            canUpload={canUpload}
            onChange={(item) => onChange({ ogMediaId: item?.id ?? null }, item)}
          />
          <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={value.robotsIndex !== false}
              onChange={(event) => onChange({ robotsIndex: event.target.checked })}
              className="size-5 accent-brand-deep"
            />
            Search engines may list this page
          </label>
        </div>
      </details>
    </div>
  );
}
