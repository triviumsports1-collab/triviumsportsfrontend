"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { findCommands, type Command } from "@/lib/saas/commands";

/** Search for a page by name, without the mouse. Loaded when it is first opened. */
export function CommandPalette({
  commands,
  onChoose,
  onClose,
}: {
  commands: Command[];
  onChoose: (command: Command) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const found = findCommands(commands, text);
  const option = (index: number) => `${list}-${index}`;

  // Closed before it leaves the page, so the browser gives the focus back.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    document.getElementById(`${list}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, list]);

  function onKeyDown(event: React.KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      onClose();
      return;
    }
    // While a word is being composed, these keys belong to the keyboard's own list.
    if (event.nativeEvent.isComposing || found.length === 0) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      setActive((active + step + found.length) % found.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onChoose(found[active]);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Find a page"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="mx-auto mb-auto mt-[10dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/45"
    >
      <div className="flex max-h-[70dvh] flex-col">
        <div className="flex items-center gap-2 border-b border-line p-2">
          <input
            type="text"
            role="combobox"
            aria-label="Find a page"
            aria-autocomplete="list"
            aria-expanded={found.length > 0}
            aria-controls={found.length > 0 ? list : undefined}
            aria-activedescendant={found.length > 0 ? option(active) : undefined}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            placeholder="Find a page"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActive(0);
            }}
            className="min-h-11 min-w-0 flex-1 rounded-xl bg-white px-3 text-base"
          />
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl px-3 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink">
            Close
          </button>
        </div>
        {found.length > 0 ? (
          <ul id={list} role="listbox" aria-label="Pages" className="overflow-y-auto overscroll-contain p-2">
            {found.map((command, index) => (
              <li
                key={command.href}
                id={option(index)}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onClick={() => onChoose(command)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm ${
                  index === active ? "bg-brand/20 font-semibold" : "font-medium"
                }`}
              >
                <span className="min-w-0 break-words">{command.label}</span>
                {command.group ? <span className="shrink-0 text-xs font-normal text-ink-muted">{command.group}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <p role="status" className={found.length > 0 ? "sr-only" : "px-5 py-6 text-sm text-ink-muted"}>
          {found.length === 0 ? "No page matches. Try another word." : `${found.length} ${found.length === 1 ? "page" : "pages"}`}
        </p>
      </div>
    </dialog>
  );
}
