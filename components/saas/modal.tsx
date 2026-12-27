"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

/** The browser's own dialog: it keeps focus inside, closes on Escape and returns focus afterwards. */
export function Modal({
  eyebrow,
  title,
  onClose,
  wide = false,
  children,
}: {
  eyebrow: string;
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Before the dialog leaves the page: a dialog closed after that no longer gives the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          // A drawer behind this one also closes on Escape.
          event.stopPropagation();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] ${wide ? "max-w-4xl" : "max-w-md"} overflow-y-auto rounded-3xl border border-line bg-white p-5 text-left text-ink shadow-2xl backdrop:bg-ink/45 sm:p-6`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-ink">{eyebrow}</p>
      <h2 id={titleId} className="mt-1 text-xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
