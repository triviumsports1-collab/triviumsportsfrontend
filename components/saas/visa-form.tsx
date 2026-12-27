"use client";

import { useState, type ReactNode } from "react";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { VisaPathway, VisaSnapshot } from "@/lib/api/types";
import { saveVisaAction } from "@/lib/saas/actions";
import { PATHWAY_LABEL } from "@/lib/saas/coach-hours";
import { primaryButton } from "@/lib/ui-classes";

const PATHWAYS = Object.keys(PATHWAY_LABEL) as VisaPathway[];
const DATES = [
  { name: "statusStartsOn", label: "Current status starts" },
  { name: "statusExpiresOn", label: "Current status expires" },
  { name: "eadExpiresOn", label: "Work permit card (EAD) expires" },
  { name: "passportExpiresOn", label: "Passport expires" },
] as const;
const FIELDS = ["currentStatus", "targetPathway", ...DATES.map((date) => date.name), "notes"];

export function VisaForm({ snapshot }: { snapshot: VisaSnapshot | null }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    const result = await saveVisaAction({
      currentStatus: data.get("currentStatus") || null,
      targetPathway: data.get("targetPathway") || null,
      workAuthorizedNow: data.get("workAuthorizedNow") === "on",
      counselEngaged: data.get("counselEngaged") === "on",
      shareWithClubs: data.get("shareWithClubs") === "on",
      statusStartsOn: data.get("statusStartsOn") || null,
      statusExpiresOn: data.get("statusExpiresOn") || null,
      eadExpiresOn: data.get("eadExpiresOn") || null,
      passportExpiresOn: data.get("passportExpiresOn") || null,
      // Not on this form. A save replaces the whole record, so it is sent back as it was.
      petitionStage: snapshot?.petitionStage ?? null,
      notes: data.get("notes") || null,
      disclaimerAccepted: data.get("disclaimerAccepted") === "on",
    });
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, FIELDS, "Could not save. Try again."));
      focusFirstError(form);
      return;
    }
    setProblem(NO_PROBLEM);
    toast("Work authorization saved.");
  }

  const pathway = (name: "currentStatus" | "targetPathway", label: string) => (
    <Field label={label} error={problem.fields[name]}>
      {(control) => (
        <select {...control} name={name} defaultValue={snapshot?.[name] ?? ""} className={inputClass}>
          <option value="">Not selected</option>
          {PATHWAYS.map((item) => (
            <option key={item} value={item}>
              {PATHWAY_LABEL[item]}
            </option>
          ))}
        </select>
      )}
    </Field>
  );

  return (
    <form onSubmit={onSubmit} aria-labelledby="visa-form" className="grid gap-6 rounded-2xl border border-line bg-white p-4 sm:p-6">
      <div>
        <h2 id="visa-form" className="text-lg font-semibold">
          Your details
        </h2>
        <p className="mt-2 rounded-xl bg-canvas px-3 py-2 text-sm text-ink-muted">
          {snapshot?.disclaimer ??
            "Trivium Sports is not a law firm and does not provide legal advice. Consult licensed immigration counsel."}
        </p>
      </div>
      {problem.detail ? <ProblemAlert detail={problem.detail} /> : null}
      <Group title="Status">
        {pathway("currentStatus", "Current status")}
        {pathway("targetPathway", "Status you are aiming for")}
        <Check name="workAuthorizedNow" on={snapshot?.workAuthorizedNow}>
          I am allowed to work in the U.S. now
        </Check>
        <Check name="counselEngaged" on={snapshot?.counselEngaged}>
          I am working with an immigration lawyer
        </Check>
      </Group>
      <Group title="Dates">
        {DATES.map((date) => (
          <Field key={date.name} label={date.label} error={problem.fields[date.name]}>
            {(control) => (
              <input {...control} name={date.name} type="date" defaultValue={snapshot?.[date.name] ?? ""} className={inputClass} />
            )}
          </Field>
        ))}
      </Group>
      <Group title="Notes and sharing">
        <Field wide label="Notes (optional)" hint="Clubs never see these notes. Trivium staff can." error={problem.fields.notes}>
          {(control) => <textarea {...control} name="notes" defaultValue={snapshot?.notes ?? ""} className={areaClass} />}
        </Field>
        <Check wide name="shareWithClubs" on={snapshot?.shareWithClubs}>
          Share this with my clubs
        </Check>
        <p className="text-sm text-ink-muted sm:col-span-2">
          Clubs then see your current status, the status you are aiming for, whether you may work now, whether you have a
          lawyer, and when your status and work permit card expire. They never see your passport date.
        </p>
        <Check wide required name="disclaimerAccepted" on={Boolean(snapshot)}>
          I understand Trivium Sports is not a law firm
        </Check>
      </Group>
      <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-auto sm:justify-self-start`}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-3 text-base font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({
  name,
  on,
  wide = false,
  required = false,
  children,
}: {
  name: string;
  on?: boolean;
  wide?: boolean;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`flex min-h-11 items-center gap-3 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>
      <input type="checkbox" name={name} required={required} defaultChecked={on} className="size-5 shrink-0 accent-brand-ink" />
      {children}
    </label>
  );
}
