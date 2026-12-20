"use client";

import { useId, useState } from "react";
import { PictureField } from "@/components/blog/picture-field";
import { areaClass, cardClass, Field, inputClass, outlineButton } from "@/components/blog/ui";
import { checkSlugAction, findTagsAction } from "@/lib/blog/actions";
import { offline } from "@/lib/blog/result";
import type { MediaItem, PostInput, PostStatus, SlugCheck } from "@/lib/blog/types";

export type Choice = { id: string; label: string };

/** Everything about a post that is not its text or its search settings. */
export function SettingsPanel({
  postId,
  post,
  status,
  categories,
  authors,
  tagNames,
  featured,
  canUpload,
  disabled,
  errors,
  note,
  significant,
  onNote,
  onSignificant,
  onChange,
  onMedia,
  onTag,
}: {
  postId: string;
  post: PostInput;
  status: PostStatus;
  categories: Choice[];
  authors: Choice[];
  tagNames: ReadonlyMap<string, string>;
  featured: MediaItem | null;
  canUpload: boolean;
  disabled: boolean;
  errors: Record<string, string>;
  note: string;
  significant: boolean;
  onNote: (note: string) => void;
  onSignificant: (value: boolean) => void;
  onChange: (patch: Partial<PostInput>) => void;
  onMedia: (items: MediaItem[]) => void;
  onTag: (tag: Choice) => void;
}) {
  const ids = useId();
  const [slug, setSlug] = useState<SlugCheck | null>(null);

  async function checkSlug() {
    if (!post.slug?.trim()) {
      setSlug(null);
      return;
    }
    const result = await checkSlugAction("post", post.slug.trim(), postId).catch(offline);
    setSlug(result.ok ? result.data : null);
  }

  const slugProblem = errors.slug ?? (slug && !slug.available ? `${slug.reason}.` : undefined);
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className={`space-y-4 p-4 sm:p-5 ${cardClass}`} aria-labelledby={`${ids}-place`}>
        <h2 id={`${ids}-place`} className="text-lg font-semibold text-ink">
          Where it goes
        </h2>
        <Field
          id={`${ids}-slug`}
          label="Address"
          error={slugProblem}
          hint={
            status === "PUBLISHED"
              ? "If you change it, the old address sends readers to the new one."
              : `/blog/${slug?.available ? slug.slug : (post.slug ?? "")}`
          }
        >
          <input
            id={`${ids}-slug`}
            value={post.slug ?? ""}
            disabled={disabled}
            maxLength={100}
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(slugProblem)}
            aria-describedby={`${ids}-slug-note`}
            onChange={(event) => {
              setSlug(null);
              onChange({ slug: event.target.value });
            }}
            onBlur={() => void checkSlug()}
            className={inputClass}
          />
        </Field>
        {slug?.suggestion && !disabled ? (
          <button
            type="button"
            className={outlineButton}
            onClick={() => {
              onChange({ slug: slug.suggestion });
              setSlug(null);
            }}
          >
            Use {slug.suggestion}
          </button>
        ) : null}
        <Field id={`${ids}-category`} label="Category" error={errors.primaryCategoryId}>
          <select
            id={`${ids}-category`}
            value={post.primaryCategoryId ?? ""}
            disabled={disabled}
            onChange={(event) => onChange({ primaryCategoryId: event.target.value || null })}
            className={inputClass}
          >
            <option value="">Choose…</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${ids}-author`} label="Author" error={errors.authorId} hint="Who readers see as the writer.">
          <select
            id={`${ids}-author`}
            value={post.authorId ?? ""}
            disabled={disabled}
            aria-describedby={`${ids}-author-note`}
            onChange={(event) => onChange({ authorId: event.target.value || null })}
            className={inputClass}
          >
            <option value="">Choose…</option>
            {authors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <TagField
          chosen={(post.tagIds ?? []).map((id) => ({ id, label: tagNames.get(id) ?? "Tag" }))}
          disabled={disabled}
          onAdd={(tag) => {
            onTag(tag);
            onChange({ tagIds: [...new Set([...(post.tagIds ?? []), tag.id])].slice(0, 20) });
          }}
          onRemove={(id) => onChange({ tagIds: (post.tagIds ?? []).filter((other) => other !== id) })}
        />
      </section>
      <section className={`space-y-4 p-4 sm:p-5 ${cardClass}`} aria-labelledby={`${ids}-look`}>
        <h2 id={`${ids}-look`} className="text-lg font-semibold text-ink">
          Picture and summary
        </h2>
        <PictureField
          label="Featured picture"
          hint="At the top of the post and in lists. At least 1200 by 630."
          error={errors.featuredMediaId}
          picture={featured}
          canUpload={canUpload}
          disabled={disabled}
          onChange={(item) => {
            onMedia(item ? [item] : []);
            onChange({ featuredMediaId: item?.id ?? null, featuredAlt: item ? (item.alt ?? "") : null });
          }}
        />
        {featured ? (
          <Field id={`${ids}-alt`} label="Description of the featured picture" error={errors.featuredAlt} hint="For people who cannot see it.">
            <input
              id={`${ids}-alt`}
              value={post.featuredAlt ?? ""}
              disabled={disabled}
              maxLength={255}
              aria-describedby={`${ids}-alt-note`}
              onChange={(event) => onChange({ featuredAlt: event.target.value })}
              className={inputClass}
            />
          </Field>
        ) : null}
        <Field id={`${ids}-excerpt`} label="Summary" error={errors.excerpt} hint="One or two sentences for lists of posts.">
          <textarea
            id={`${ids}-excerpt`}
            rows={3}
            value={post.excerpt ?? ""}
            disabled={disabled}
            maxLength={500}
            aria-describedby={`${ids}-excerpt-note`}
            onChange={(event) => onChange({ excerpt: event.target.value })}
            className={areaClass}
          />
        </Field>
      </section>
      {disabled ? null : (
        <section className={`space-y-4 p-4 sm:p-5 ${cardClass}`} aria-labelledby={`${ids}-next`}>
          <h2 id={`${ids}-next`} className="text-lg font-semibold text-ink">
            Next save
          </h2>
          <Field id={`${ids}-note`} label="Note for the version list (optional)">
            <input
              id={`${ids}-note`}
              value={note}
              maxLength={255}
              onChange={(event) => onNote(event.target.value)}
              className={inputClass}
            />
          </Field>
          {status === "PUBLISHED" ? (
            <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={significant}
                onChange={(event) => onSignificant(event.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-brand-deep"
              />
              <span>
                Show today as the &ldquo;updated&rdquo; date
                <span className="block text-ink-muted">For real changes to the text, not for small corrections.</span>
              </span>
            </label>
          ) : null}
        </section>
      )}
    </div>
  );
}

function TagField({
  chosen,
  disabled,
  onAdd,
  onRemove,
}: {
  chosen: Choice[];
  disabled: boolean;
  onAdd: (tag: Choice) => void;
  onRemove: (id: string) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Choice[] | null>(null);
  const [message, setMessage] = useState("");

  async function search() {
    const result = await findTagsAction(query.trim()).catch(offline);
    if (!result.ok) {
      setMessage(result.detail ?? "");
      return;
    }
    const open = result.data.content
      .filter((tag) => !chosen.some((item) => item.id === tag.id))
      .map((tag) => ({ id: tag.id, label: tag.page.name }));
    setFound(open);
    setMessage(open.length === 0 ? "No other tags found." : open.length === 1 ? "1 tag found." : `${open.length} tags found.`);
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="text-sm font-medium text-ink">
        Tags
      </p>
      {chosen.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-2">
          {chosen.map((tag) => (
            <li key={tag.id}>
              <button
                type="button"
                disabled={disabled}
                className={outlineButton}
                aria-label={`Remove tag ${tag.label}`}
                onClick={() => onRemove(tag.id)}
              >
                {tag.label}
                <span aria-hidden="true" className="ml-2">
                  ×
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {disabled ? null : (
        <div className="mt-2 flex items-end gap-2">
          <label className="flex-1 text-sm text-ink-muted">
            Find a tag
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void search();
                }
              }}
              className={inputClass}
            />
          </label>
          <button type="button" className={outlineButton} onClick={() => void search()}>
            Find
          </button>
        </div>
      )}
      <p role="status" className="mt-1 text-sm text-ink-muted">
        {message}
      </p>
      {found && found.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-2">
          {found.map((tag) => (
            <li key={tag.id}>
              <button
                type="button"
                className={outlineButton}
                aria-label={`Add tag ${tag.label}`}
                onClick={() => {
                  onAdd(tag);
                  setFound(found.filter((item) => item.id !== tag.id));
                }}
              >
                + {tag.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
