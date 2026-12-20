"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useImperativeHandle, useMemo, useState, type Ref } from "react";
import { EditorToolbar } from "@/components/blog/editor-toolbar";
import { EditorToolsContext, type EditorTools } from "@/components/blog/editor-context";
import { postExtensions } from "@/components/blog/editor-extensions";
import { MediaPicker } from "@/components/blog/media-picker";
import { tidy } from "@/lib/blog/post-form";
import type { DocNode, MediaItem } from "@/lib/blog/types";
import "./prose.css";

export type RichEditorHandle = {
  /** Puts in text that came from the server, without counting as an edit. */
  replace: (doc: DocNode | null) => void;
  focus: () => void;
};

/** An empty document has no line to type on, so the editor starts its own. */
function loadable(doc: DocNode | null): DocNode | null {
  return doc?.content?.length ? doc : null;
}

export default function RichEditor({
  handle,
  initial,
  media,
  editable,
  canUpload,
  suggestedLinks,
  onChange,
  onMedia,
}: {
  handle: Ref<RichEditorHandle>;
  initial: DocNode | null;
  media: ReadonlyMap<string, MediaItem>;
  editable: boolean;
  canUpload: boolean;
  suggestedLinks: { title: string; path: string }[];
  onChange: (doc: DocNode) => void;
  /** Pictures somebody chose, so the screen knows their address. */
  onMedia: (items: MediaItem[]) => void;
}) {
  const [picker, setPicker] = useState<{ title: string; multiple: boolean; onPick: (items: MediaItem[]) => void } | null>(null);
  const editor = useEditor(
    {
      extensions: postExtensions,
      content: loadable(initial),
      editable,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: "post-prose",
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": "Post text",
          spellcheck: "true",
        },
      },
      onUpdate: ({ editor: current }) => onChange(tidy(current.getJSON() as DocNode)),
    },
    [editable],
  );

  useImperativeHandle(
    handle,
    () => ({
      replace: (doc) => {
        if (!editor) {
          return;
        }
        const { from, to } = editor.state.selection;
        const focused = editor.isFocused;
        editor.commands.setContent(loadable(doc), { emitUpdate: false });
        const end = editor.state.doc.content.size;
        if (focused) {
          editor.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
        }
      },
      focus: () => editor?.commands.focus(),
    }),
    [editor],
  );

  const tools = useMemo<EditorTools>(() => ({ picture: (id) => media.get(id), choose: setPicker }), [media]);

  if (!editor) {
    return <p className="p-4 text-sm text-ink-muted">Loading the editor…</p>;
  }
  return (
    <EditorToolsContext value={tools}>
      <div className="rounded-2xl border border-line bg-white focus-within:border-brand-deep">
        {editable ? <EditorToolbar editor={editor} suggestedLinks={suggestedLinks} choose={setPicker} /> : null}
        <EditorContent editor={editor} className="p-4 sm:p-6" />
      </div>
      {picker ? (
        <MediaPicker
          title={picker.title}
          multiple={picker.multiple}
          canUpload={canUpload}
          onClose={() => setPicker(null)}
          onPick={(items) => {
            onMedia(items);
            picker.onPick(items);
            setPicker(null);
          }}
        />
      ) : null}
    </EditorToolsContext>
  );
}
