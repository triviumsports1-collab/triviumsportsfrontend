"use client";

import { useState, type ReactNode } from "react";
import { outlineButton, primaryButton } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { offline, TRY_AGAIN, type Failure, type Result } from "@/lib/blog/result";

/** Asks once before something happens. Stays open and explains if it did not work. */
export function ConfirmDialog<T>({
  eyebrow,
  title,
  confirm,
  ready = true,
  action,
  onDone,
  onClose,
  children,
}: {
  eyebrow: string;
  title: string;
  confirm: string;
  ready?: boolean;
  action: () => Promise<Result<T>>;
  onDone: (data: T) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);

  async function run() {
    setPending(true);
    setProblem(null);
    const result = await action().catch(offline);
    setPending(false);
    if (result.ok) {
      onDone(result.data);
    } else {
      setProblem(result);
    }
  }

  return (
    <Modal eyebrow={eyebrow} title={title} onClose={onClose}>
      <div className="mt-3 space-y-3 text-sm leading-6 text-ink-muted">{children}</div>
      {problem ? (
        <div className="mt-3">
          <ProblemAlert detail={problem.detail ?? (hasFields(problem) ? null : TRY_AGAIN)} fieldErrors={problem.fieldErrors} />
          {problem.uses?.length ? (
            <ul className="mt-2 list-disc pl-5 text-sm text-ink">
              {problem.uses.map((use) => (
                <li key={use}>{use}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus className={outlineButton} onClick={onClose}>
          Go back
        </button>
        <button type="button" disabled={pending || !ready} className={primaryButton} onClick={() => void run()}>
          {pending ? "One moment…" : confirm}
        </button>
      </div>
    </Modal>
  );
}

function hasFields(problem: Failure): boolean {
  return Object.keys(problem.fieldErrors ?? {}).length > 0;
}
