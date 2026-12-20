"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DeleteTermDialog } from "@/components/blog/delete-term-dialog";
import { FormButtons } from "@/components/blog/form-buttons";
import { SortableList } from "@/components/blog/sortable-list";
import { EMPTY_TERM, TermFields } from "@/components/blog/term-fields";
import { Field, inputClass, outlineButton, Pill, primaryButton } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { orderCategoriesAction, saveCategoryAction } from "@/lib/blog/actions";
import { headline, shortErrors } from "@/lib/blog/field-errors";
import { offline, type Failure } from "@/lib/blog/result";
import type { Category, MediaItem } from "@/lib/blog/types";

type Editing = { category: Category | null; parentId: string | null };

export function CategoryManager({ tree, pictures, canUpload }: { tree: Category[]; pictures: MediaItem[]; canUpload: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [problem, setProblem] = useState<Failure | null>(null);
  /** The order on screen while it is being saved. */
  const [order, setOrder] = useState<{ parentId: string | null; ids: string[] } | null>(null);

  function arranged(list: Category[], parentId: string | null): Category[] {
    if (!order || order.parentId !== parentId) {
      return list;
    }
    return [...list].sort((a, b) => order.ids.indexOf(a.id) - order.ids.indexOf(b.id));
  }

  async function reorder(parentId: string | null, ids: string[]) {
    setOrder({ parentId, ids });
    setProblem(null);
    const result = await orderCategoriesAction(parentId, ids).catch(offline);
    if (!result.ok) {
      setProblem(result);
    }
    setOrder(null);
    router.refresh();
  }

  const choices = tree.flatMap((top) => [
    { id: top.id, label: top.page.name },
    ...top.children.map((child) => ({ id: child.id, label: `${top.page.name} › ${child.page.name}` })),
  ]);

  const row = (category: Category) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="break-words font-medium text-ink">{category.page.name}</p>
        <p className="break-all text-sm text-ink-muted">
          {category.path} · {category.posts === 1 ? "1 post" : `${category.posts} posts`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {category.system ? <Pill>Default</Pill> : null}
        {category.parentId === null && !category.system ? (
          <button
            type="button"
            className={outlineButton}
            aria-label={`Add a subcategory to ${category.page.name}`}
            onClick={() => setEditing({ category: null, parentId: category.id })}
          >
            Add subcategory
          </button>
        ) : null}
        <button
          type="button"
          className={outlineButton}
          aria-label={`Edit ${category.page.name}`}
          onClick={() => setEditing({ category, parentId: category.parentId })}
        >
          Edit
        </button>
        {category.system ? null : (
          <button
            type="button"
            className={outlineButton}
            aria-label={`Delete ${category.page.name}`}
            onClick={() => setDeleting(category)}
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Every post has one category. A category can have subcategories, one level deep. Drag to change the order, or use the
        arrows.
      </p>
      <button type="button" className={primaryButton} onClick={() => setEditing({ category: null, parentId: null })}>
        New category
      </button>
      <ProblemAlert detail={headline(problem)} />
      <SortableList
        items={arranged(tree, null)}
        name={(item) => item.page.name}
        disabled={order !== null}
        onReorder={(ids) => void reorder(null, ids)}
      >
        {(top) => (
          <>
            {row(top)}
            {top.children.length > 0 ? (
              <div className="mt-3 border-l-2 border-line pl-2 sm:pl-4">
                <SortableList
                  items={arranged(top.children, top.id)}
                  name={(item) => item.page.name}
                  disabled={order !== null}
                  onReorder={(ids) => void reorder(top.id, ids)}
                >
                  {row}
                </SortableList>
              </div>
            ) : null}
          </>
        )}
      </SortableList>
      {editing ? (
        <CategoryDialog
          editing={editing}
          parents={tree.filter((top) => !top.system && top.id !== editing.category?.id)}
          picture={pictures.find((item) => item.id === editing.category?.page.ogMediaId) ?? null}
          canUpload={canUpload}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteTermDialog
          type="categories"
          id={deleting.id}
          version={deleting.version}
          name={deleting.page.name}
          posts={deleting.posts}
          choices={choices}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}

function CategoryDialog({
  editing,
  parents,
  picture: firstPicture,
  canUpload,
  onClose,
}: {
  editing: Editing;
  parents: Category[];
  picture: MediaItem | null;
  canUpload: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const parentField = useId();
  const { category } = editing;
  const [page, setPage] = useState(category?.page ?? EMPTY_TERM);
  const [picture, setPicture] = useState(firstPicture);
  const [parentId, setParentId] = useState(editing.parentId ?? "");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  const errors = shortErrors(problem);
  const hasChildren = (category?.children.length ?? 0) > 0;

  async function save() {
    setPending(true);
    setProblem(null);
    const result = await saveCategoryAction(category?.id ?? null, {
      version: category?.version ?? null,
      parentId: parentId || null,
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
    <Modal eyebrow="Categories" title={category ? `Edit ${category.page.name}` : "New category"} onClose={onClose} wide>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ProblemAlert detail={headline(problem)} />
        <TermFields
          type="category"
          id={category?.id ?? null}
          value={page}
          picture={picture}
          canUpload={canUpload}
          errors={errors}
          introLabel="Introduction"
          onChange={(patch, item) => {
            setPage((old) => ({ ...old, ...patch }));
            if (item !== undefined) {
              setPicture(item);
            }
          }}
        />
        {category?.system ? null : (
          <Field
            id={parentField}
            label="Inside"
            error={errors.parentId}
            hint={hasChildren ? "It has subcategories, so it stays at the top level." : undefined}
          >
            <select
              id={parentField}
              value={parentId}
              disabled={hasChildren}
              onChange={(event) => setParentId(event.target.value)}
              className={inputClass}
            >
              <option value="">Top level</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.page.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <FormButtons pending={pending} onClose={onClose} />
      </form>
    </Modal>
  );
}
