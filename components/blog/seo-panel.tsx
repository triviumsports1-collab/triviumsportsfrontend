"use client";

import { useId, useState } from "react";
import { MediaImage } from "@/components/blog/media-image";
import { PictureField } from "@/components/blog/picture-field";
import { areaClass, cardClass, Field, inputClass } from "@/components/blog/ui";
import { seoOf } from "@/lib/blog/post-form";
import { cut, DESCRIPTION_MAX, effectiveSeo, lengthHint, TITLE_MAX } from "@/lib/blog/seo-hints";
import type { MediaItem, PostInput, SeoInput } from "@/lib/blog/types";

const TONE = { ok: "text-ink-muted", warn: "text-amber-900", bad: "font-medium text-red-800" };
type TextKey =
  | "seoTitle"
  | "metaDescription"
  | "focusKeyword"
  | "canonicalUrl"
  | "ogTitle"
  | "ogDescription"
  | "ogImageAlt"
  | "twitterTitle"
  | "twitterDescription"
  | "breadcrumbTitle";

/** Search engines, sharing and their previews. Empty fields use the post's own text, shown as the placeholder. */
export function SeoPanel({
  post,
  path,
  site,
  featured,
  share,
  canUpload,
  disabled,
  errors,
  onChange,
  onMedia,
}: {
  post: PostInput;
  path: string;
  site: string;
  featured: MediaItem | null;
  share: MediaItem | null;
  canUpload: boolean;
  disabled: boolean;
  errors: Record<string, string>;
  onChange: (patch: Partial<SeoInput>) => void;
  onMedia: (items: MediaItem[]) => void;
}) {
  const ids = useId();
  const seo = seoOf(post);
  const shown = effectiveSeo(post);
  const picture = share ?? featured;
  // Kept as typed, so a comma or space at the end does not vanish while typing.
  const [secondary, setSecondary] = useState((seo.secondaryKeywords ?? []).join(", "));

  function text(
    key: TextKey,
    label: string,
    options: { max: number; placeholder?: string; hint?: string; rows?: number; range?: [number, number]; value?: string } = { max: 120 },
  ) {
    const id = `${ids}-${key}`;
    const value = seo[key] ?? "";
    const measured = options.range ? lengthHint((options.value ?? value).length, ...options.range) : null;
    const props = {
      id,
      value,
      disabled,
      maxLength: options.max,
      placeholder: options.placeholder,
      "aria-invalid": Boolean(errors[key]),
      "aria-describedby": `${id}-note`,
      onChange: (event: { target: { value: string } }) => onChange({ [key]: event.target.value }),
    };
    return (
      <Field
        id={id}
        label={label}
        error={errors[key]}
        hint={
          measured ? (
            <>
              <span className={TONE[measured.tone]}>{measured.text}.</span> {options.hint}
            </>
          ) : (
            options.hint
          )
        }
      >
        {options.rows ? <textarea rows={options.rows} className={areaClass} {...props} /> : <input className={inputClass} {...props} />}
      </Field>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        <section className={`space-y-4 p-4 sm:p-5 ${cardClass}`} aria-labelledby={`${ids}-search`}>
          <h2 id={`${ids}-search`} className="text-lg font-semibold text-ink">
            Search engines
          </h2>
          {text("focusKeyword", "Focus keyword", { max: 100, hint: "The words people would search for to find this post." })}
          <Field id={`${ids}-secondary`} label="Other keywords (optional)" hint="Up to 5, with commas between them." error={errors.secondaryKeywords}>
            <input
              id={`${ids}-secondary`}
              value={secondary}
              disabled={disabled}
              aria-describedby={`${ids}-secondary-note`}
              onChange={(event) => {
                setSecondary(event.target.value);
                const list = event.target.value.split(",").map((word) => word.trim()).filter(Boolean);
                onChange({ secondaryKeywords: [...new Set(list)].slice(0, 5) });
              }}
              className={inputClass}
            />
          </Field>
          {text("seoTitle", "Title for search engines", {
            max: 120,
            placeholder: post.title ?? "",
            range: [30, TITLE_MAX],
            value: shown.title,
            hint: seo.seoTitle ? undefined : "Empty: the post's title is used.",
          })}
          {text("metaDescription", "Description for search engines", {
            max: 320,
            rows: 3,
            placeholder: seo.metaDescription ? "" : shown.description,
            range: [120, DESCRIPTION_MAX],
            value: shown.description,
            hint: seo.metaDescription ? undefined : "Empty: the summary is used.",
          })}
        </section>
        <section className={`space-y-4 p-4 sm:p-5 ${cardClass}`} aria-labelledby={`${ids}-share`}>
          <h2 id={`${ids}-share`} className="text-lg font-semibold text-ink">
            Sharing
          </h2>
          <PictureField
            label="Picture for sharing"
            hint="At least 1200 by 630. Empty: the featured picture is used."
            picture={share}
            canUpload={canUpload}
            disabled={disabled}
            onChange={(item) => {
              onMedia(item ? [item] : []);
              onChange({ ogMediaId: item?.id ?? null, ogImageAlt: item ? (item.alt ?? "") : null });
            }}
          />
          {share ? text("ogImageAlt", "Description of the sharing picture", { max: 255 }) : null}
          {text("ogTitle", "Title on Facebook and LinkedIn", { max: 120, placeholder: shown.title })}
          {text("ogDescription", "Text on Facebook and LinkedIn", { max: 300, rows: 2, placeholder: shown.description })}
          {text("twitterTitle", "Title on X", { max: 120, placeholder: shown.ogTitle })}
          {text("twitterDescription", "Text on X", { max: 300, rows: 2, placeholder: shown.ogDescription })}
          <Field id={`${ids}-card`} label="Layout on X">
            <select
              id={`${ids}-card`}
              value={seo.twitterCard ?? "summary_large_image"}
              disabled={disabled}
              onChange={(event) => onChange({ twitterCard: event.target.value as SeoInput["twitterCard"] })}
              className={inputClass}
            >
              <option value="summary_large_image">Large picture</option>
              <option value="summary">Small picture</option>
            </select>
          </Field>
        </section>
        <details className={`px-4 py-2 sm:px-5 ${cardClass}`}>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink">Advanced</summary>
          <div className="space-y-4 pb-3 pt-2">
            {text("breadcrumbTitle", "Short title for the path at the top", { max: 80, placeholder: post.title ?? "" })}
            {text("canonicalUrl", "Original address (canonical)", {
              max: 500,
              placeholder: `${site}${path}`,
              hint: "Only if this text was first published somewhere else.",
            })}
            <Field id={`${ids}-schema`} label="Kind of article" hint="News article is for dated news only.">
              <select
                id={`${ids}-schema`}
                value={seo.schemaType ?? "BlogPosting"}
                disabled={disabled}
                aria-describedby={`${ids}-schema-note`}
                onChange={(event) => onChange({ schemaType: event.target.value as SeoInput["schemaType"] })}
                className={inputClass}
              >
                <option value="BlogPosting">Blog post</option>
                <option value="Article">Article</option>
                <option value="NewsArticle">News article</option>
              </select>
            </Field>
            {(
              [
                ["robotsIndex", "Search engines may list this post"],
                ["robotsFollow", "Search engines may follow its links"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center gap-3 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={seo[key] !== false}
                  disabled={disabled}
                  onChange={(event) => onChange({ [key]: event.target.checked })}
                  className="size-5 accent-brand-deep"
                />
                {label}
              </label>
            ))}
          </div>
        </details>
      </div>
      <section className="space-y-5 self-start xl:sticky xl:top-4" aria-labelledby={`${ids}-previews`}>
        <h2 id={`${ids}-previews`} className="text-lg font-semibold text-ink">
          Previews
        </h2>
        <Preview name="Google">
          <div className="p-4">
            <p className="truncate text-xs text-ink-muted">{`${new URL(site).host}${path.replaceAll("/", " › ")}`}</p>
            <p className="mt-1 text-lg leading-snug text-[#1a0dab]">{cut(shown.title, TITLE_MAX) || "Title"}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">{cut(shown.description, DESCRIPTION_MAX) || "Description"}</p>
          </div>
        </Preview>
        <Preview name="Facebook and LinkedIn">
          <SharePicture picture={picture} />
          <div className="border-t border-line bg-canvas p-3">
            <p className="text-xs text-ink-muted">{new URL(site).host}</p>
            <p className="mt-0.5 font-semibold leading-snug text-ink">{cut(shown.ogTitle, 90) || "Title"}</p>
            <p className="mt-0.5 text-sm text-ink-muted">{cut(shown.ogDescription, 110)}</p>
          </div>
        </Preview>
        <Preview name="X">
          {seo.twitterCard === "summary" ? (
            <div className="flex items-stretch">
              <div className="w-28 shrink-0">
                <SharePicture picture={picture} small />
              </div>
              <div className="min-w-0 p-3">
                <p className="font-semibold leading-snug text-ink">{cut(shown.twitterTitle, 70) || "Title"}</p>
                <p className="mt-0.5 text-sm text-ink-muted">{cut(shown.twitterDescription, 100)}</p>
              </div>
            </div>
          ) : (
            <>
              <SharePicture picture={picture} />
              <div className="border-t border-line p-3">
                <p className="font-semibold leading-snug text-ink">{cut(shown.twitterTitle, 70) || "Title"}</p>
                <p className="mt-0.5 text-sm text-ink-muted">{cut(shown.twitterDescription, 100)}</p>
              </div>
            </>
          )}
        </Preview>
        <p className="text-sm text-ink-muted">Close to the real thing. Each site decides in the end what it shows.</p>
      </section>
    </div>
  );
}

function Preview({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <figure>
      <figcaption className="mb-1 text-sm font-medium text-ink">{name}</figcaption>
      <div className="max-w-lg overflow-hidden rounded-xl border border-line bg-white">{children}</div>
    </figure>
  );
}

function SharePicture({ picture, small = false }: { picture: MediaItem | null; small?: boolean }) {
  return picture ? (
    <MediaImage picture={picture} alt="" className={small ? "h-full w-full object-cover" : "aspect-[1.91/1] w-full object-cover"} />
  ) : (
    <div className={`flex items-center justify-center bg-canvas text-sm text-ink-muted ${small ? "h-full min-h-28" : "aspect-[1.91/1]"}`}>
      No picture yet
    </div>
  );
}
