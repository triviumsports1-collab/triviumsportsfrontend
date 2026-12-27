"use client";

import { useState } from "react";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { Timesheet } from "@/lib/api/types";
import { createTimesheetAction, submitTimesheetAction } from "@/lib/saas/actions";
import { describeHours, formatDuration } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

/**
 * Where hours can be logged. `placementId` is set for real placements; it is absent only for the
 * legacy fallback (club membership without a placement), which the API accepts while
 * `trivium.time.require-placement` is off. Such hours cannot be invoiced until ops links a placement.
 */
export type TimesheetTarget = {
  key: string;
  organizationId: string;
  placementId?: string;
  label: string;
};

const FIELDS = ["periodStart", "periodEnd", "minutesWorked", "notes"];

export function TimesheetForm({ targets }: { targets: TimesheetTarget[] }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);
  const [minutes, setMinutes] = useState("");
  const [selectedKey, setSelectedKey] = useState(targets[0]?.key ?? "");
  const selected = targets.find((target) => target.key === selectedKey) ?? targets[0];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selected) {
      return;
    }
    const data = new FormData(form);
    setPending(true);
    const result = await createTimesheetAction({
      organizationId: selected.organizationId,
      placementId: selected.placementId,
      periodStart: String(data.get("periodStart")),
      periodEnd: String(data.get("periodEnd")),
      minutesWorked: Number(data.get("minutesWorked")),
      notes: String(data.get("notes") ?? ""),
    });
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, FIELDS, "Could not save your hours. Try again."));
      focusFirstError(form);
      return;
    }
    form.reset();
    setMinutes("");
    setProblem(NO_PROBLEM);
    toast("Saved as a draft. Submit it when you are ready.");
  }

  const total = Number(minutes);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      {problem.detail ? (
        <div className="sm:col-span-2">
          <ProblemAlert detail={problem.detail} />
        </div>
      ) : null}
      <Field
        wide
        label="Club"
        hint={
          selected && !selected.placementId
            ? "You have no active placement at this club yet. Hours saved here need a placement before they can be billed."
            : undefined
        }
      >
        {(control) => (
          <select
            {...control}
            name="target"
            value={selected?.key ?? ""}
            onChange={(event) => setSelectedKey(event.target.value)}
            className={inputClass}
          >
            {targets.map((target) => (
              <option key={target.key} value={target.key}>
                {target.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="First day" error={problem.fields.periodStart}>
        {(control) => <input {...control} name="periodStart" type="date" required className={inputClass} />}
      </Field>
      <Field label="Last day" error={problem.fields.periodEnd}>
        {(control) => <input {...control} name="periodEnd" type="date" required className={inputClass} />}
      </Field>
      <Field
        label="Minutes worked"
        error={problem.fields.minutesWorked}
        hint={Number.isInteger(total) && total >= 60 ? `That is ${formatDuration(total)}.` : "For example, 90 for an hour and a half."}
      >
        {(control) => (
          <input
            {...control}
            name="minutesWorked"
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <Field wide label="Notes (optional)" error={problem.fields.notes}>
        {(control) => <textarea {...control} name="notes" className={areaClass} />}
      </Field>
      <button type="submit" disabled={pending || !selected} className={`${primaryButton} w-full sm:col-span-2 sm:w-auto sm:justify-self-start`}>
        {pending ? "Saving…" : "Save draft"}
      </button>
    </form>
  );
}

export function SubmitTimesheetButton({ timesheet }: { timesheet: Timesheet }) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (timesheet.status !== "DRAFT" && timesheet.status !== "REJECTED") {
    return null;
  }
  const again = timesheet.status === "REJECTED";
  const label = again ? "Submit again" : "Submit";
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        aria-label={`${label}: ${describeHours(timesheet)}`}
        className={again ? outlineButton : primaryButton}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await submitTimesheetAction(timesheet.id);
          setPending(false);
          if (!result.ok) setError(result.problem?.detail ?? "Could not submit. Try again.");
          else toast("Submitted. Your club reviews it next.");
        }}
      >
        {pending ? "Submitting…" : label}
      </button>
      {error ? (
        <p role="alert" className="mt-1 max-w-xs text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
