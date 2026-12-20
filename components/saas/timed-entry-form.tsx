"use client";

import { useMemo, useState } from "react";
import { createTimesheetAction } from "@/lib/saas/actions";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { CoachVenue } from "@/lib/api/types";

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
  const [placementId, setPlacementId] = useState(placements[0]?.placementId ?? "");
  const placementVenues = useMemo(
    () => venues.filter((venue) => venue.placementId === placementId),
    [venues, placementId],
  );
  const [locationId, setLocationId] = useState("");
  const venue = placementVenues.find((item) => item.locationId === locationId) ?? placementVenues[0];
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);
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
    setSaved(null);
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
      setDetail(result.problem?.detail ?? "Could not save hours");
      setFields(result.fieldErrors ?? {});
      return;
    }
    form.reset();
    setDetail(null);
    setFields({});
    setAmbiguity(null);
    setStartOffset(undefined);
    setEndOffset(undefined);
    setEventId(newEventId());
    setSaved("Saved as a draft. Submit it below when you are ready.");
  }

  if (placements.length === 0) {
    return null;
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      <ProblemAlert detail={detail} fieldErrors={fields} />
      {saved ? (
        <p role="status" className="text-sm text-ink sm:col-span-2">
          {saved}
        </p>
      ) : null}
      <label className="text-sm font-medium">
        Club
        <select
          name="placement"
          value={placement?.placementId ?? ""}
          onChange={(event) => {
            setPlacementId(event.target.value);
            setLocationId("");
          }}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
        >
          {placements.map((item) => (
            <option key={item.placementId} value={item.placementId}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Venue
        <select
          name="venue"
          value={venue?.locationId ?? ""}
          onChange={(event) => {
            setLocationId(event.target.value);
            resetOffsets();
          }}
          disabled={placementVenues.length === 0}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
        >
          {placementVenues.map((item) => (
            <option key={item.locationId} value={item.locationId}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {placementVenues.length === 0 ? (
        <p className="text-sm text-ink-muted sm:col-span-2">
          This club has no venues set up yet. Ask the club to add one before you log hours.
        </p>
      ) : (
        <p className="text-sm text-ink-muted sm:col-span-2">
          Enter the times as the clock showed at the venue ({venue?.timeZone.replaceAll("_", " ")}).
        </p>
      )}
      <label className="text-sm font-medium">
        Date
        <input name="workDate" onChange={resetOffsets} type="date" required className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <label className="text-sm font-medium">
        End date (only if you finished after midnight)
        <input name="endDate" onChange={resetOffsets} type="date" className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <label className="text-sm font-medium">
        Start time
        <input name="startTime" onChange={resetOffsets} type="time" required className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <label className="text-sm font-medium">
        End time
        <input name="endTime" onChange={resetOffsets} type="time" required className="mt-1 min-h-11 w-full rounded-xl border border-line px-3" />
      </label>
      <label className="text-sm font-medium">
        Unpaid break (minutes)
        <input
          name="breakMinutes"
          type="number"
          min={0}
          max={600}
          defaultValue={0}
          className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
        />
      </label>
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
      <label className="text-sm font-medium sm:col-span-2">
        Notes
        <textarea name="notes" maxLength={4000} className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2" />
      </label>
      <button
        type="submit"
        disabled={pending || placementVenues.length === 0}
        className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
      >
        {pending ? "Saving…" : "Save draft"}
      </button>
    </form>
  );
}
