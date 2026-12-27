"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { Field, focusFirstError, formProblem, inputClass, NO_PROBLEM, type FormProblem } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { createVenueAction, updateVenueAction } from "@/lib/saas/actions";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const SHOWN = ["name", "timeZone", "addressText"] as const;

/** `zones` is built on the server (see `timeZoneOptions`) so server and browser render the same list. */
export function VenueForm({
  organizationId,
  defaultTimeZone,
  zones,
}: {
  organizationId: string;
  defaultTimeZone?: string | null;
  zones: string[];
}) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<FormProblem>(NO_PROBLEM);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    setPending(true);
    const result = await createVenueAction({
      organizationId,
      name,
      addressText: String(data.get("addressText") ?? "").trim() || undefined,
      timeZone: String(data.get("timeZone")),
    });
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, SHOWN, "Could not save the venue"));
      focusFirstError(form);
      return;
    }
    form.reset();
    setProblem(NO_PROBLEM);
    toast(`${name} added.`);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      {problem.detail ? (
        <div className="sm:col-span-2">
          <ProblemAlert detail={problem.detail} />
        </div>
      ) : null}
      <Field label="Venue name" error={problem.fields.name}>
        {(control) => <input {...control} name="name" required maxLength={120} className={inputClass} />}
      </Field>
      <Field label="Time zone" error={problem.fields.timeZone}>
        {(control) => (
          <select {...control} name="timeZone" required defaultValue={defaultTimeZone ?? "America/New_York"} className={inputClass}>
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Address (optional)" wide error={problem.fields.addressText}>
        {(control) => <input {...control} name="addressText" maxLength={255} className={inputClass} />}
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Add venue"}
        </button>
      </div>
    </form>
  );
}

/** Switching a venue off is asked first, because coaches can no longer record hours there. */
export function VenueActiveToggle({ locationId, name, active }: { locationId: string; name: string; active: boolean }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(): Promise<string | null> {
    const result = await updateVenueAction(locationId, { active: !active });
    if (!result.ok) return result.problem?.detail ?? "Could not update the venue";
    toast(active ? `${name} deactivated.` : `${name} reactivated.`);
    return null;
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={`${active ? "Deactivate" : "Reactivate"}: ${name}`}
        className={outlineButton}
        onClick={async () => {
          if (active) {
            setAsking(true);
            return;
          }
          setPending(true);
          setError(await change());
          setPending(false);
        }}
      >
        {active ? "Deactivate" : "Reactivate"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {asking ? (
        <ConfirmDialog
          eyebrow={name}
          title="Deactivate this venue?"
          confirm="Deactivate"
          run={async () => {
            const failed = await change();
            if (failed) return <ProblemAlert detail={failed} />;
            setAsking(false);
            return null;
          }}
          onClose={() => setAsking(false)}
        >
          <p>It can no longer be chosen for new shifts or hours. Past shifts and hours stay, and you can reactivate it later.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
