"use client";

import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { createVenueAction, updateVenueAction } from "@/lib/saas/actions";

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
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    const result = await createVenueAction({
      organizationId,
      name: String(data.get("name") ?? "").trim(),
      addressText: String(data.get("addressText") ?? "").trim() || undefined,
      timeZone: String(data.get("timeZone")),
    });
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Could not save the venue");
      setFields(result.fieldErrors ?? {});
      return;
    }
    form.reset();
    setDetail(null);
    setFields({});
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      <ProblemAlert detail={detail} fieldErrors={fields} />
      <label className="text-sm font-medium">
        Venue name
        <input name="name" required maxLength={120} className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <label className="text-sm font-medium">
        Time zone
        <select
          name="timeZone"
          required
          defaultValue={defaultTimeZone ?? "America/New_York"}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
        >
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        Address (optional)
        <input name="addressText" maxLength={255} className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
      >
        {pending ? "Saving…" : "Add venue"}
      </button>
    </form>
  );
}

export function VenueActiveToggle({ locationId, active }: { locationId: string; active: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
        onClick={async () => {
          setPending(true);
          const result = await updateVenueAction(locationId, { active: !active });
          setPending(false);
          setError(result.ok ? null : (result.problem?.detail ?? "Could not update the venue"));
        }}
      >
        {active ? "Deactivate" : "Reactivate"}
      </button>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
