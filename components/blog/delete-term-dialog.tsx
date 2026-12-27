"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import { inputClass, labelClass } from "@/components/blog/ui";
import { useToast } from "@/components/saas/toast";
import { deleteTermAction } from "@/lib/blog/actions";

/** Deletes a category, tag or author, and first asks where its posts go. */
export function DeleteTermDialog({
  type,
  id,
  version,
  name,
  posts,
  choices,
  onClose,
}: {
  type: "categories" | "tags" | "authors";
  id: string;
  version: number;
  name: string;
  /** Null if the number is not known. */
  posts: number | null;
  choices: { id: string; label: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [target, setTarget] = useState("");
  const tag = type === "tags";
  return (
    <ConfirmDialog
      eyebrow={name}
      title={tag ? "Delete this tag?" : type === "authors" ? "Delete this author?" : "Delete this category?"}
      confirm="Delete"
      ready={!posts || target !== ""}
      action={() => deleteTermAction(type, id, version, target || null)}
      onClose={onClose}
      onDone={() => {
        onClose();
        toast(tag ? "Tag deleted." : type === "authors" ? "Author deleted." : "Category deleted.");
        router.refresh();
      }}
    >
      {tag ? (
        <p>Posts keep their text and lose this tag. You can give them another tag instead.</p>
      ) : posts ? (
        <p>{posts === 1 ? "One post uses it. Choose where that post goes." : `${posts} posts use it. Choose where they go.`}</p>
      ) : posts === 0 ? (
        <p>No posts use it.</p>
      ) : (
        <p>If it has posts, choose who takes them over.</p>
      )}
      <p>Its address then sends visitors to the new place, or to the blog.</p>
      {posts !== 0 ? (
        <label className={labelClass}>
          {tag ? "Replace with (optional)" : "Move posts to"}
          <select value={target} onChange={(event) => setTarget(event.target.value)} className={inputClass}>
            <option value="">{tag ? "No replacement" : "Choose…"}</option>
            {choices
              .filter((choice) => choice.id !== id)
              .map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
          </select>
        </label>
      ) : null}
    </ConfirmDialog>
  );
}
