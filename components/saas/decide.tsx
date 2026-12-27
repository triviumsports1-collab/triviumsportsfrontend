"use client";

import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { Modal } from "@/components/saas/modal";
import { ReasonForm } from "@/components/saas/payments/reason-form";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { ActionResult } from "@/lib/saas/actions";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/** What came back from the API. `detail` says why it was refused; `said` replaces the usual message when it worked. */
export type Outcome = { ok: boolean; detail?: string; said?: string };

export function outcomeOf(result: ActionResult): Outcome {
  return { ok: result.ok, detail: Object.values(result.fieldErrors ?? {})[0] ?? result.problem?.detail };
}

type Shared = {
  /** The button's words. */
  label: string;
  /** Which record the button belongs to: read out with the button, and shown above the dialog's title. */
  about: string;
  title: string;
  /** Shown once it worked. */
  done: string;
  /** The exact effect, with amounts. */
  children: ReactNode;
};

/** A button that says exactly what will happen and asks once before it acts. */
export function ConfirmAction({
  label,
  about,
  title,
  confirm = label,
  typeWord,
  quiet = false,
  done,
  run,
  children,
}: Shared & { confirm?: string; typeWord?: string; quiet?: boolean; run: () => Promise<Outcome> }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);

  async function start() {
    const result = await run().catch((): Outcome => ({ ok: false }));
    if (!result.ok) return <ProblemAlert detail={result.detail ?? "That did not go through. Try again."} />;
    setOpen(false);
    toast(result.said ?? done);
    return null;
  }

  return (
    <>
      <button type="button" aria-label={`${label}: ${about}`} onClick={() => setOpen(true)} className={quiet ? outlineButton : primaryButton}>
        {label}
      </button>
      {open ? (
        <ConfirmDialog eyebrow={about} title={title} confirm={confirm} typeWord={typeWord} run={start} onClose={() => setOpen(false)}>
          {children}
        </ConfirmDialog>
      ) : null}
    </>
  );
}

/** A button that asks for a reason, which is kept with the record, before it rejects, undoes or closes something. */
export function ReasonAction({
  label,
  about,
  title,
  question,
  help,
  submit = label,
  least,
  most,
  done,
  run,
  children,
}: Shared & {
  question: string;
  help?: string;
  submit?: string;
  least?: number;
  most?: number;
  run: (reason: string) => Promise<Outcome>;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" aria-label={`${label}: ${about}`} onClick={() => setOpen(true)} className={outlineButton}>
        {label}
      </button>
      {open ? (
        <Modal eyebrow={about} title={title} onClose={close}>
          <div className="mb-3 mt-3 text-sm leading-6 text-ink-muted">{children}</div>
          <ReasonForm
            label={question}
            help={help}
            submit={submit}
            least={least}
            most={most}
            onSubmit={run}
            onDone={() => {
              close();
              toast(done);
            }}
            onCancel={close}
          />
        </Modal>
      ) : null}
    </>
  );
}
