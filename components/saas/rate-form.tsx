"use client";

import { useState } from "react";
import { Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { addPlacementRateAction } from "@/lib/saas/actions";
import { parseMajorToMinor } from "@/lib/saas/money";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const SHOWN = ["effectiveFrom", "payMinorPerHour", "billMinorPerHour", "reason"];

/**
 * Adds an effective-dated rate, or asks for it when a second finance person has to approve. Hours already approved keep
 * the rate frozen at their approval.
 */
export function RateForm({
  placementId,
  about,
  startsOn,
  needsApproval,
}: {
  placementId: string;
  about: string;
  startsOn: string | null;
  needsApproval: boolean;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);
  const label = needsApproval ? "Change rate" : "Add rate";

  function close() {
    setOpen(false);
    setProblem(NO_PROBLEM);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const pay = parseMajorToMinor(String(data.get("pay") ?? ""));
    const bill = parseMajorToMinor(String(data.get("bill") ?? ""));
    const fields: Record<string, string> = {};
    if (pay === null || pay < 0) fields.payMinorPerHour = "Enter an hourly rate, for example 28.50";
    if (bill === null || bill < 0) fields.billMinorPerHour = "Enter an hourly rate, for example 45.00";
    else if (pay !== null && bill < pay) fields.billMinorPerHour = "The club rate must be at least the coach rate";
    if (pay === null || bill === null || Object.keys(fields).length > 0) {
      setProblem({ detail: null, fields });
      focusFirstError(form);
      return;
    }
    setPending(true);
    const result = await addPlacementRateAction({
      placementId,
      effectiveFrom: String(data.get("effectiveFrom")),
      payMinorPerHour: pay,
      billMinorPerHour: bill,
      reason: String(data.get("reason") ?? "").trim(),
    }).catch((): Awaited<ReturnType<typeof addPlacementRateAction>> => ({ ok: false }));
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, SHOWN, "Could not save this rate"));
      focusFirstError(form);
      return;
    }
    close();
    toast(
      result.waiting
        ? "Sent for approval. The current rate stays until another finance person approves it."
        : "Rate saved. It applies from its date.",
    );
  }

  return (
    <>
      <button type="button" aria-label={`${label}: ${about}`} onClick={() => setOpen(true)} className={outlineButton}>
        {label}
      </button>
      {open ? (
        <Modal eyebrow={about} title={needsApproval ? "Ask for other rates" : "Add a rate"} onClose={close}>
          <form onSubmit={submit} className="mt-3 grid gap-3 text-sm">
            <p className="leading-6 text-ink-muted">
              {needsApproval ? "Another finance person approves the rate before it applies. " : ""}
              Approved hours keep their rate. A back-dated rate needs adjustments for hours already approved.
            </p>
            <ProblemAlert detail={problem.detail} />
            <Field label="Effective from" hint="The first working day it applies to" error={problem.fields.effectiveFrom}>
              {(control) => (
                <input {...control} name="effectiveFrom" type="date" required min={startsOn ?? undefined} className={inputClass} />
              )}
            </Field>
            <Field label="Coach pay per hour" error={problem.fields.payMinorPerHour}>
              {(control) => <input {...control} name="pay" inputMode="decimal" required autoComplete="off" className={inputClass} />}
            </Field>
            <Field label="Club rate per hour" error={problem.fields.billMinorPerHour}>
              {(control) => <input {...control} name="bill" inputMode="decimal" required autoComplete="off" className={inputClass} />}
            </Field>
            <Field label="Reason" error={problem.fields.reason}>
              {(control) => <input {...control} name="reason" required minLength={5} maxLength={512} className={inputClass} />}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={close} className={outlineButton}>
                Go back
              </button>
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Saving…" : needsApproval ? "Ask for approval" : "Save rate"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
