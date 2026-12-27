"use client";

import { useMemo, useState } from "react";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { CoachVenue } from "@/lib/api/types";
import { createTimesheetAction } from "@/lib/saas/actions";
import { primaryButton } from "@/lib/ui-classes";

/** The API's names for the inputs below. */
const FIELDS = ["locationId", "startedAtLocal", "endedAtLocal", "breakMinutes", "notes"];

export type TimedPlacementOption = {
  placementId: string;
  organizationId: string;
  label: string;
};

function newEventId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Start/end time entry at a venue. Times are typed as the clock showed at the venue; the server
 * converts them using the venue's time zone and works out the minutes. When a time happens twice
 * (clocks moved back) the server asks which one, and the form shows the choice.
 */
export function TimedEntryForm({ placements, venues }: { placements: TimedPlacementOption[]; venues: CoachVenue[] }) {
  // Start on a club where hours can be saved: one without venues only shows a note.
  const [placementId, setPlacementId] = useState(
    () => (placements.find((item) => venues.some((venue) => venue.placementId === item.placementId)) ?? placements[0])?.placementId ?? "",
  );
  const placementVenues = useMemo(
    () => venues.filter((venue) => venue.placementId === placementId),
    [venues, placementId],
  );
  const [locationId, setLocationId] = useState("");
  const venue = placementVenues.find((item) => item.locationId === locationId) ?? placementVenues[0];
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const [problem, setProblem] = useState(NO_PROBLEM);
  const [eventId, setEventId] = useState(newEventId);
  const [ambiguity, setAmbiguity] = useState<{ which: "start" | "end"; offsets: string[] } | null>(null);
  const [startOffset, setStartOffset] = useState<string | undefined>(undefined);
  const [endOffset, setEndOffset] = useState<string | undefined>(undefined);
  const placement = placements.find((item) => item.placementId === placementId) ?? placements[0];

  function resetOffsets() {
    setAmbiguity(null);
    setStartOffset(undefined);
    setEndOffset(undefined);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!placement || !venue) return;
    const data = new FormData(form);
    const date = String(data.get("workDate"));
    const endDate = String(data.get("endDate") || date);
    setPending(true);
    const result = await createTimesheetAction({
      organizationId: placement.organizationId,
      placementId: placement.placementId,
      locationId: venue.locationId,
      startedAtLocal: `${date}T${String(data.get("startTime"))}`,
      endedAtLocal: `${endDate}T${String(data.get("endTime"))}`,
      breakMinutes: Number(data.get("breakMinutes") || 0),
      startOffset,
      endOffset,
      notes: String(data.get("notes") ?? ""),
      clientEventId: eventId,
    });
    setPending(false);
    if (!result.ok) {
      const offsets = result.problem?.ambiguousOffsets;
      if (offsets && offsets.length > 1) {
        setAmbiguity({ which: result.problem?.field === "endOffset" ? "end" : "start", offsets });
      }
      setProblem(formProblem(result, FIELDS, "Could not save your hours. Try again."));
      focusFirstError(form);
      return;
    }
    form.reset();
    setProblem(NO_PROBLEM);
    setAmbiguity(null);
    setStartOffset(undefined);
    setEndOffset(undefined);
    setEventId(newEventId());
    toast("Saved as a draft. Submit it when you are ready.");
  }

  if (placements.length === 0) {
    return null;
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      {problem.detail ? (
        <div className="sm:col-span-2">
          <ProblemAlert detail={problem.detail} />
        </div>
      ) : null}
      <Field label="Club">
        {(control) => (
          <select
            {...control}
            name="placement"
            value={placement?.placementId ?? ""}
            onChange={(event) => {
              setPlacementId(event.target.value);
              setLocationId("");
            }}
            className={inputClass}
          >
            {placements.map((item) => (
              <option key={item.placementId} value={item.placementId}>
                {item.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Venue" error={problem.fields.locationId}>
        {(control) => (
          <select
            {...control}
            name="venue"
            value={venue?.locationId ?? ""}
            onChange={(event) => {
              setLocationId(event.target.value);
              resetOffsets();
            }}
            disabled={placementVenues.length === 0}
            className={inputClass}
          >
            {placementVenues.map((item) => (
              <option key={item.locationId} value={item.locationId}>
                {item.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <p className="text-sm text-ink-muted sm:col-span-2">
        {placementVenues.length === 0
          ? "This club has no venues set up yet. Ask the club to add one before you log hours."
          : `Enter the times as the clock showed at the venue (${venue?.timeZone.replaceAll("_", " ")}).`}
      </p>
      <Field label="Date">
        {(control) => <input {...control} name="workDate" onChange={resetOffsets} type="date" required className={inputClass} />}
      </Field>
      <Field label="End date (optional)" hint="Only if you finished after midnight.">
        {(control) => <input {...control} name="endDate" onChange={resetOffsets} type="date" className={inputClass} />}
      </Field>
      <Field label="Start time" error={problem.fields.startedAtLocal}>
        {(control) => <input {...control} name="startTime" onChange={resetOffsets} type="time" required className={inputClass} />}
      </Field>
      <Field label="End time" error={problem.fields.endedAtLocal}>
        {(control) => <input {...control} name="endTime" onChange={resetOffsets} type="time" required className={inputClass} />}
      </Field>
      <Field label="Unpaid break (minutes)" error={problem.fields.breakMinutes}>
        {(control) => (
          <input
            {...control}
            name="breakMinutes"
            type="number"
            inputMode="numeric"
            min={0}
            max={600}
            defaultValue={0}
            className={inputClass}
          />
        )}
      </Field>
      {ambiguity ? (
        <fieldset className="grid gap-2 rounded-xl border border-line p-3 text-sm sm:col-span-2">
          <legend className="px-1 font-medium">
            The {ambiguity.which} time happened twice that night. Which one?
          </legend>
          {ambiguity.offsets.map((offset, index) => (
            <label key={offset} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name={`${ambiguity.which}Offset`}
                value={offset}
                checked={(ambiguity.which === "start" ? startOffset : endOffset) === offset}
                onChange={() => (ambiguity.which === "start" ? setStartOffset(offset) : setEndOffset(offset))}
              />
              {index === 0 ? "The first time (before the clocks went back)" : "The second time (after the clocks went back)"}
              <span className="text-ink-muted">UTC{offset}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <Field wide label="Notes (optional)" error={problem.fields.notes}>
        {(control) => <textarea {...control} name="notes" maxLength={4000} className={areaClass} />}
      </Field>
      <button
        type="submit"
        disabled={pending || placementVenues.length === 0}
        className={`${primaryButton} w-full sm:col-span-2 sm:w-auto sm:justify-self-start`}
      >
        {pending ? "Saving…" : "Save draft"}
      </button>
    </form>
  );
}
