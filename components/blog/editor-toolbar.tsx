"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Field, inputClass, outlineButton, primaryButton } from "@/components/blog/ui";
import type { EditorTools } from "@/components/blog/editor-context";
import { Modal } from "@/components/saas/modal";
import { isAllowedLink, isOwnPage, normalizeLink } from "@/lib/blog/links";
import type { MediaItem } from "@/lib/blog/types";

const tool =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-ink hover:bg-canvas aria-pressed:bg-brand disabled:opacity-40";
const select = "min-h-11 shrink-0 rounded-lg border border-line bg-white px-2 text-sm text-ink";

const asBlock = (item: MediaItem) => ({ mediaId: item.id, alt: item.alt ?? "", caption: item.caption ?? "" });

export function EditorToolbar({
  editor,
  suggestedLinks,
  choose,
}: {
  editor: Editor;
  suggestedLinks: { title: string; path: string }[];
  choose: EditorTools["choose"];
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [linking, setLinking] = useState<{ href: string; nofollow: boolean; existing: boolean } | null>(null);
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      blockquote: e.isActive("blockquote"),
      table: e.isActive("table"),
      style: e.isActive("heading", { level: 2 }) ? "2" : e.isActive("heading", { level: 3 }) ? "3" : "",
      callout: e.isActive("callout") ? String(e.getAttributes("callout").kind) : "",
      undo: e.can().undo(),
      redo: e.can().redo(),
      empty: e.state.selection.empty,
    }),
  });

  const controls = () => Array.from(bar.current?.querySelectorAll<HTMLElement>("button:not(:disabled), select") ?? []);

  /** One stop for the Tab key; the left and right arrows move between the controls. */
  function makeStop(stop: HTMLElement | undefined) {
    bar.current?.querySelectorAll<HTMLElement>("button, select").forEach((item) => {
      item.tabIndex = item === stop ? 0 : -1;
    });
  }

  // After every change: the control that was the stop may have been disabled or removed.
  useEffect(() => {
    const available = controls();
    makeStop(available.find((item) => item.getAttribute("tabindex") === "0") ?? available[0]);
  });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step && event.key !== "Home" && event.key !== "End") {
      return;
    }
    const available = controls();
    const index = available.indexOf(event.target as HTMLElement);
    if (index < 0) {
      return;
    }
    event.preventDefault();
    const next = step ? (index + step + available.length) % available.length : event.key === "Home" ? 0 : available.length - 1;
    available[next]?.focus();
  }

  const chain = () => editor.chain().focus();

  function openLink() {
    const attributes = editor.getAttributes("link");
    setLinking({ href: String(attributes.href ?? ""), nofollow: attributes.nofollow === true, existing: on.link });
  }

  return (
    <>
      <div
        ref={bar}
        role="toolbar"
        aria-label="Text formatting"
        onKeyDown={onKeyDown}
        onFocus={(event) => makeStop(event.target)}
        className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-t-2xl border-b border-line bg-white p-2"
      >
        <select
          aria-label="Text style"
          value={on.style}
          onChange={(event) => {
            const level = Number(event.target.value);
            if (level === 2 || level === 3) {
              chain().setHeading({ level }).run();
            } else {
              chain().setParagraph().run();
            }
          }}
          className={select}
        >
          <option value="">Text</option>
          <option value="2">Heading</option>
          <option value="3">Subheading</option>
        </select>
        <Tool label="Bold" on={on.bold} run={() => chain().toggleBold().run()}>
          <b aria-hidden="true">B</b>
        </Tool>
        <Tool label="Italic" on={on.italic} run={() => chain().toggleItalic().run()}>
          <i aria-hidden="true">I</i>
        </Tool>
        <Tool label="Underline" on={on.underline} run={() => chain().toggleUnderline().run()}>
          <u aria-hidden="true">U</u>
        </Tool>
        <Tool label="Strikethrough" on={on.strike} run={() => chain().toggleStrike().run()}>
          <s aria-hidden="true">S</s>
        </Tool>
        <Tool label="Code" on={on.code} run={() => chain().toggleCode().run()}>
          <span aria-hidden="true">{"<>"}</span>
        </Tool>
        <Tool label="Link" on={on.link} disabled={on.empty && !on.link} run={openLink}>
          Link
        </Tool>
        <Tool label="Bulleted list" on={on.bulletList} run={() => chain().toggleBulletList().run()}>
          • List
        </Tool>
        <Tool label="Numbered list" on={on.orderedList} run={() => chain().toggleOrderedList().run()}>
          1. List
        </Tool>
        <Tool label="Quote" on={on.blockquote} run={() => chain().toggleBlockquote().run()}>
          Quote
        </Tool>
        <select
          aria-label="Callout box"
          value={on.callout}
          onChange={(event) => {
            const kind = event.target.value;
            if (!kind) {
              chain().lift("callout").run();
            } else if (on.callout) {
              chain().updateAttributes("callout", { kind }).run();
            } else {
              chain().wrapIn("callout", { kind }).run();
            }
          }}
          className={select}
        >
          <option value="">No box</option>
          <option value="info">Box: good to know</option>
          <option value="tip">Box: tip</option>
          <option value="warning">Box: watch out</option>
        </select>
        <Tool label="Dividing line" run={() => chain().setHorizontalRule().run()}>
          Line
        </Tool>
        <Tool
          label="Insert a table"
          disabled={on.table}
          run={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          Table
        </Tool>
        <Tool
          label="Insert a picture"
          run={() =>
            choose({
              title: "Choose a picture",
              multiple: false,
              onPick: ([item]) => item && insertBlock(editor, { type: "image", attrs: asBlock(item) }),
            })
          }
        >
          Picture
        </Tool>
        <Tool
          label="Insert a picture gallery"
          run={() =>
            choose({
              title: "Choose pictures for a gallery",
              multiple: true,
              onPick: (items) => insertBlock(editor, { type: "gallery", attrs: { images: items.slice(0, 30).map(asBlock) } }),
            })
          }
        >
          Gallery
        </Tool>
        <Tool
          label="Insert questions and answers"
          run={() => insertBlock(editor, { type: "faq", attrs: { items: [{ question: "", answer: "" }] } })}
        >
          Questions
        </Tool>
        <Tool label="Undo" disabled={!on.undo} run={() => chain().undo().run()}>
          Undo
        </Tool>
        <Tool label="Redo" disabled={!on.redo} run={() => chain().redo().run()}>
          Redo
        </Tool>
        {on.table ? (
          <div role="group" aria-label="Table" className="flex w-full flex-wrap gap-1 border-t border-line pt-1">
            <Tool run={() => chain().addRowAfter().run()}>Add row</Tool>
            <Tool run={() => chain().addColumnAfter().run()}>Add column</Tool>
            <Tool run={() => chain().deleteRow().run()}>Delete row</Tool>
            <Tool run={() => chain().deleteColumn().run()}>Delete column</Tool>
            <Tool run={() => chain().toggleHeaderRow().run()}>Header row</Tool>
            <Tool run={() => chain().deleteTable().run()}>Delete table</Tool>
          </div>
        ) : null}
      </div>
      {linking ? (
        <LinkDialog
          start={linking}
          suggested={suggestedLinks}
          onClose={() => setLinking(null)}
          onRemove={() => {
            setLinking(null);
            chain().extendMarkRange("link").unsetLink().run();
          }}
          onSave={(href, nofollow) => {
            setLinking(null);
            chain().extendMarkRange("link").setMark("link", { href, nofollow }).run();
          }}
        />
      ) : null}
    </>
  );
}

/** Puts a block between paragraphs, also when the cursor is inside a list or table, with a line to go on after it. */
function insertBlock(editor: Editor, block: { type: string; attrs: Record<string, unknown> }) {
  const { $to } = editor.state.selection;
  const at = $to.depth > 0 ? $to.after(1) : editor.state.selection.to;
  const last = at >= editor.state.doc.content.size;
  editor
    .chain()
    .insertContentAt(at, last ? [block, { type: "paragraph" }] : block)
    .run();
}

function Tool({
  label,
  on,
  disabled = false,
  run,
  children,
}: {
  /** Needed when the visible text is only a symbol or shorter than what it does. */
  label?: string;
  on?: boolean;
  disabled?: boolean;
  run: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={tool} aria-label={label} title={label} aria-pressed={on} disabled={disabled} onClick={run}>
      {children}
    </button>
  );
}

function LinkDialog({
  start,
  suggested,
  onSave,
  onRemove,
  onClose,
}: {
  start: { href: string; nofollow: boolean; existing: boolean };
  suggested: { title: string; path: string }[];
  onSave: (href: string, nofollow: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const [href, setHref] = useState(start.href);
  const [nofollow, setNofollow] = useState(start.nofollow);
  const [error, setError] = useState<string>();
  const address = normalizeLink(href);
  return (
    <Modal eyebrow="Post text" title={start.existing ? "Change link" : "Add a link"} onClose={onClose}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isAllowedLink(address)) {
            onSave(address, nofollow && !isOwnPage(address));
          } else {
            setError("Use a web address, an email address, or a page of this site such as /clubs.");
          }
        }}
      >
        <Field id={id} label="Address" error={error} hint="For example https://example.com or /clubs">
          <input
            id={id}
            value={href}
            autoFocus
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) => setHref(event.target.value)}
            aria-describedby={`${id}-note`}
            aria-invalid={Boolean(error)}
            className={inputClass}
          />
        </Field>
        {suggested.length > 0 ? (
          <div>
            <p className="text-sm font-medium text-ink">Related posts</p>
            <ul className="mt-1 space-y-1">
              {suggested.map((item) => (
                <li key={item.path}>
                  <button type="button" className={`${outlineButton} max-w-full !whitespace-normal text-left`} onClick={() => setHref(item.path)}>
                    {item.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {address && !isOwnPage(address) && !address.startsWith("mailto:") ? (
          <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={nofollow}
              onChange={(event) => setNofollow(event.target.checked)}
              className="size-5 accent-brand-deep"
            />
            Paid or untrusted link (tells search engines not to follow it)
          </label>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          {start.existing ? (
            <button type="button" className={outlineButton} onClick={onRemove}>
              Remove link
            </button>
          ) : null}
          <button type="button" className={outlineButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={primaryButton}>
            Save link
          </button>
        </div>
      </form>
    </Modal>
  );
}
