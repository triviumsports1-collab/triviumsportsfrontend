"use client";

import { useState } from "react";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { endPlacementAction } from "@/lib/saas/actions";
import { formatDate } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/** Ends a placement: the coach can log hours up to and including the end date, never after. */
export function EndPlacementButton({ placementId, startsOn, about }: { placementId: string; startsOn: string | null; about: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);

  function close() {
    setOpen(false);
    setProblem(NO_PROBLEM);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const endsOn = String(data.get("endsOn"));
    setPending(true);
    const result = await endPlacementAction(placementId, endsOn, String(data.get("reason") ?? "").trim());
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, ["endsOn", "reason"], "Could not end the placement"));
      focusFirstError(form);
      return;
    }
    close();
    toast(`Placement ends on ${formatDate(endsOn)}.`);
  }

  return (
    <>
      <button type="button" aria-label={`End placement: ${about}`} onClick={() => setOpen(true)} className={outlineButton}>
        End placement
      </button>
      {open ? (
        <Modal eyebrow={about} title="End this placement?" onClose={close}>
          <form onSubmit={submit} className="mt-3 grid gap-3">
            <p className="text-sm leading-6 text-ink-muted">
              The coach can log hours up to and including the last working day, not after. Approved hours are still
              invoiced and paid. To see which shifts this touches first, open the placement.
            </p>
            <ProblemAlert detail={problem.detail} />
            <Field label="Last working day" error={problem.fields.endsOn}>
              {(control) => <input {...control} name="endsOn" type="date" required min={startsOn ?? undefined} className={inputClass} />}
            </Field>
            <Field label="Reason" error={problem.fields.reason}>
              {(control) => <textarea {...control} name="reason" required minLength={3} maxLength={255} className={areaClass} />}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={close} className={outlineButton}>
                Go back
              </button>
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Ending…" : "End placement"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
