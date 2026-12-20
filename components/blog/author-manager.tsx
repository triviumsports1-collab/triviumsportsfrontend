"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DeleteTermDialog } from "@/components/blog/delete-term-dialog";
import { FormButtons } from "@/components/blog/form-buttons";
import { MediaImage } from "@/components/blog/media-image";
import { PictureField } from "@/components/blog/picture-field";
import { EMPTY_TERM, TermFields } from "@/components/blog/term-fields";
import { areaClass, cardClass, Field, inputClass, outlineButton, Pill, primaryButton } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { saveAuthorAction } from "@/lib/blog/actions";
import { headline, shortErrors } from "@/lib/blog/field-errors";
import { offline, type Failure } from "@/lib/blog/result";
import type { Author, MediaItem } from "@/lib/blog/types";

export type Account = { id: string; email: string };

export function AuthorManager({
  authors,
  pictures,
  accounts,
  canUpload,
}: {
  authors: Author[];
  pictures: MediaItem[];
  /** Null for editors, who may not see the list of accounts. */
  accounts: Account[] | null;
  canUpload: boolean;
}) {
  const [editing, setEditing] = useState<{ author: Author | null } | null>(null);
  const [deleting, setDeleting] = useState<Author | null>(null);
  return (
    <>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        The people readers see as writers. Show only details the person has agreed to publish.
      </p>
      <button type="button" className={primaryButton} onClick={() => setEditing({ author: null })}>
        New author
      </button>
      {authors.length > 0 ? (
        <ul className={`divide-y divide-line ${cardClass}`}>
          {authors.map((author) => (
            <li key={author.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                {author.avatar ? (
                  <MediaImage picture={author.avatar} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                ) : null}
                <div className="min-w-0">
                  <p className="break-words font-medium text-ink">{author.page.name}</p>
                  <p className="break-words text-sm text-ink-muted">
                    {[author.roleTitle, author.livePosts === 1 ? "1 published post" : `${author.livePosts} published posts`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {author.active ? null : <Pill>Not in use</Pill>}
                <button type="button" className={outlineButton} aria-label={`Edit ${author.page.name}`} onClick={() => setEditing({ author })}>
                  Edit
                </button>
                <button type="button" className={outlineButton} aria-label={`Delete ${author.page.name}`} onClick={() => setDeleting(author)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {editing ? (
        <AuthorDialog
          author={editing.author}
          picture={pictures.find((item) => item.id === editing.author?.page.ogMediaId) ?? null}
          accounts={accounts}
          canUpload={canUpload}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteTermDialog
          type="authors"
          id={deleting.id}
          version={deleting.version}
          name={deleting.page.name}
          posts={null}
          choices={authors.filter((author) => author.active).map((author) => ({ id: author.id, label: author.page.name }))}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}

function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function AuthorDialog({
  author,
  picture: firstPicture,
  accounts,
  canUpload,
  onClose,
}: {
  author: Author | null;
  picture: MediaItem | null;
  accounts: Account[] | null;
  canUpload: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const ids = useId();
  const [page, setPage] = useState(author?.page ?? EMPTY_TERM);
  const [picture, setPicture] = useState(firstPicture);
  const [avatar, setAvatar] = useState(author?.avatar ?? null);
  const [roleTitle, setRoleTitle] = useState(author?.roleTitle ?? "");
  const [credentials, setCredentials] = useState((author?.credentials ?? []).join("\n"));
  const [links, setLinks] = useState((author?.sameAs ?? []).join("\n"));
  const [userId, setUserId] = useState(author?.userId ?? "");
  const [active, setActive] = useState(author?.active ?? true);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  const errors = shortErrors(problem);

  async function save() {
    setPending(true);
    setProblem(null);
    const result = await saveAuthorAction(author?.id ?? null, {
      version: author?.version ?? null,
      userId: userId || null,
      roleTitle: roleTitle.trim() || null,
      credentials: lines(credentials),
      sameAs: lines(links),
      avatarMediaId: avatar?.id ?? null,
      active,
      page,
    }).catch(offline);
    setPending(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <Modal eyebrow="Authors" title={author ? `Edit ${author.page.name}` : "New author"} onClose={onClose} wide>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ProblemAlert detail={headline(problem)} />
        <TermFields
          type="author"
          id={author?.id ?? null}
          value={page}
          picture={picture}
          canUpload={canUpload}
          errors={errors}
          introLabel="About the author"
          onChange={(patch, item) => {
            setPage((old) => ({ ...old, ...patch }));
            if (item !== undefined) {
              setPicture(item);
            }
          }}
        />
        <Field id={`${ids}-role`} label="Role" hint="For example: Head coach" error={errors.roleTitle}>
          <input
            id={`${ids}-role`}
            value={roleTitle}
            maxLength={120}
            onChange={(event) => setRoleTitle(event.target.value)}
            aria-describedby={`${ids}-role-note`}
            className={inputClass}
          />
        </Field>
        <PictureField label="Photo" picture={avatar} canUpload={canUpload} onChange={setAvatar} />
        <Field id={`${ids}-credentials`} label="Qualifications" hint="One on each line, up to 10." error={errors.credentials}>
          <textarea
            id={`${ids}-credentials`}
            rows={3}
            value={credentials}
            onChange={(event) => setCredentials(event.target.value)}
            aria-describedby={`${ids}-credentials-note`}
            className={areaClass}
          />
        </Field>
        <Field
          id={`${ids}-links`}
          label="Public profiles"
          hint="Full https addresses, one on each line. For example a LinkedIn page."
          error={errors.sameAs}
        >
          <textarea
            id={`${ids}-links`}
            rows={3}
            value={links}
            onChange={(event) => setLinks(event.target.value)}
            aria-describedby={`${ids}-links-note`}
            className={areaClass}
          />
        </Field>
        {accounts ? (
          <Field id={`${ids}-account`} label="Dashboard account (optional)" hint="Never shown to readers." error={errors.userId}>
            <select
              id={`${ids}-account`}
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              aria-describedby={`${ids}-account-note`}
              className={inputClass}
            >
              <option value="">None</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.email}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="size-5 accent-brand-deep"
          />
          Can be chosen for new posts
        </label>
        <FormButtons pending={pending} onClose={onClose} />
      </form>
    </Modal>
  );
}
