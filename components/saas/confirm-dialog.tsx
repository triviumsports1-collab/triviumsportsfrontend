"use client";

import { useState, type ReactNode } from "react";
import { Modal } from "@/components/saas/modal";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/** Says exactly what will happen and asks once. Stays open and explains if it did not work. */
export function ConfirmDialog({
  eyebrow,
  title,
  confirm,
  ready = true,
  run,
  onClose,
  children,
}: {
  eyebrow: string;
  title: string;
  confirm: string;
  ready?: boolean;
  /** Does it. Resolves to null when it worked, else to what to show. */
  run: () => Promise<ReactNode>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<ReactNode>(null);

  async function start() {
    setPending(true);
    setProblem(null);
    const found = await run();
    setPending(false);
    setProblem(found);
  }

  return (
    <Modal eyebrow={eyebrow} title={title} onClose={onClose}>
      <div className="mt-3 space-y-3 text-sm leading-6 text-ink-muted">{children}</div>
      {problem ? <div className="mt-3">{problem}</div> : null}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus className={outlineButton} onClick={onClose}>
          Go back
        </button>
        <button type="button" disabled={pending || !ready} className={primaryButton} onClick={() => void start()}>
          {pending ? "One moment…" : confirm}
        </button>
      </div>
    </Modal>
  );
}
