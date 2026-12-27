"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeleteTermDialog } from "@/components/blog/delete-term-dialog";
import { FormButtons } from "@/components/blog/form-buttons";
import { EMPTY_TERM, TermFields } from "@/components/blog/term-fields";
import { cardClass, outlineButton, primaryButton } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { saveTagAction } from "@/lib/blog/actions";
import { headline, shortErrors } from "@/lib/blog/field-errors";
import { offline, type Failure } from "@/lib/blog/result";
import type { MediaItem, Tag } from "@/lib/blog/types";

export function TagManager({
  tags,
  choices,
  pictures,
  canUpload,
}: {
  tags: Tag[];
  /** For replacing a tag: more than the page shows. */
  choices: { id: string; label: string }[];
  pictures: MediaItem[];
  canUpload: boolean;
}) {
  const [editing, setEditing] = useState<{ tag: Tag | null } | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);
  return (
    <>
      <button type="button" className={primaryButton} onClick={() => setEditing({ tag: null })}>
        New tag
      </button>
      {tags.length > 0 ? (
        <ul className={`divide-y divide-line ${cardClass}`}>
          {tags.map((tag) => (
            <li key={tag.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="break-words font-medium text-ink">{tag.page.name}</p>
                <p className="break-words text-sm text-ink-muted">
                  {tag.path} · {tag.livePosts === 1 ? "1 published post" : `${tag.livePosts} published posts`}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={outlineButton} aria-label={`Edit ${tag.page.name}`} onClick={() => setEditing({ tag })}>
                  Edit
                </button>
                <button type="button" className={outlineButton} aria-label={`Delete ${tag.page.name}`} onClick={() => setDeleting(tag)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {editing ? (
        <TagDialog
          tag={editing.tag}
          picture={pictures.find((item) => item.id === editing.tag?.page.ogMediaId) ?? null}
          canUpload={canUpload}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteTermDialog
          type="tags"
          id={deleting.id}
          version={deleting.version}
          name={deleting.page.name}
          posts={null}
          choices={choices}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}

function TagDialog({
  tag,
  picture: firstPicture,
  canUpload,
  onClose,
}: {
  tag: Tag | null;
  picture: MediaItem | null;
  canUpload: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [page, setPage] = useState(tag?.page ?? EMPTY_TERM);
  const [picture, setPicture] = useState(firstPicture);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);

  async function save() {
    setPending(true);
    setProblem(null);
    const result = await saveTagAction(tag?.id ?? null, { version: tag?.version ?? null, page }).catch(offline);
    setPending(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    onClose();
    toast("Tag saved.");
    router.refresh();
  }

  return (
    <Modal eyebrow="Tags" title={tag ? `Edit ${tag.page.name}` : "New tag"} onClose={onClose} wide>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ProblemAlert detail={headline(problem)} />
        <TermFields
          type="tag"
          id={tag?.id ?? null}
          value={page}
          picture={picture}
          canUpload={canUpload}
          errors={shortErrors(problem)}
          introLabel="Introduction"
          onChange={(patch, item) => {
            setPage((old) => ({ ...old, ...patch }));
            if (item !== undefined) {
              setPicture(item);
            }
          }}
        />
        <FormButtons pending={pending} onClose={onClose} />
      </form>
    </Modal>
  );
}
