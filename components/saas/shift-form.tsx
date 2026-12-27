"use client";

import { useRef, useState } from "react";
import { Field, focusFirstError, formProblem, inputClass, NO_PROBLEM, type FormProblem } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { ClubCoachOption } from "@/lib/api/types";
import { assignShiftAction } from "@/lib/saas/actions";
import { personLabel } from "@/lib/saas/labels";
import { searchClubCoachesAction } from "@/lib/saas/lookup-actions";
import { zoneAbbreviation, zonedLocalToIso } from "@/lib/saas/zoned-time";
import { primaryButton } from "@/lib/ui-classes";

export type ShiftVenue = { id: string; name: string; timeZone: string };

const SHOWN = ["coachUserId", "locationId", "startsAt", "endsAt", "location", "activityType"] as const;

/**
 * Assign a placed coach to a court time. Coaches are picked by name (never typed as an id) and times are entered in
 * the venue's own time zone, whatever zone this browser is in.
 */
export function ShiftForm({
  organizationId,
  coaches: initialCoaches,
  venues,
  clubTimeZone,
}: {
  organizationId: string;
  coaches: ClubCoachOption[];
  venues: ShiftVenue[];
  clubTimeZone: string | null;
}) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<FormProblem>(NO_PROBLEM);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<ClubCoachOption[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only placed coaches can be scheduled; the lookup also lists applicants, who are left out here.
  const coaches = (query.trim() && found ? found : initialCoaches).filter((coach) => coach.placed);
  const [venueId, setVenueId] = useState(venues.length === 1 ? venues[0].id : "");

  const venue = venues.find((candidate) => candidate.id === venueId);
  const timeZone = venue?.timeZone ?? clubTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  function search(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    if (!value.trim()) {
      setFound(null);
      setSearchError(null);
      return;
    }
    timer.current = setTimeout(async () => {
      const result = await searchClubCoachesAction(organizationId, value);
      if (result.ok) {
        setFound(result.options);
        setSearchError(null);
      } else {
        setSearchError(result.detail);
      }
    }, 250);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const coach = coaches.find((candidate) => candidate.userId === data.get("coachUserId"));
    const startsAt = String(data.get("startsAt"));
    const endsAt = String(data.get("endsAt"));
    const wrong: Record<string, string> = {};
    if (!coach) wrong.coachUserId = "Choose a coach.";
    // Compared as instants, so a night when the clocks change is judged correctly.
    if (zonedLocalToIso(endsAt, timeZone) <= zonedLocalToIso(startsAt, timeZone)) wrong.endsAt = "The end has to be after the start.";
    if (!coach || wrong.endsAt) {
      setProblem({ detail: null, fields: wrong });
      focusFirstError(form);
      return;
    }
    setPending(true);
    const result = await assignShiftAction({
      organizationId,
      coachUserId: coach.userId,
      placementId: coach.placementId ?? undefined,
      locationId: venueId || undefined,
      startsAt: zonedLocalToIso(startsAt, timeZone),
      endsAt: zonedLocalToIso(endsAt, timeZone),
      location: String(data.get("location") ?? ""),
      activityType: String(data.get("activityType") ?? ""),
    });
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, SHOWN, "Could not assign the shift"));
      focusFirstError(form);
      return;
    }
    form.reset();
    setProblem(NO_PROBLEM);
    toast(`Shift assigned to ${personLabel(coach.displayName, coach.email)}.`);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      {problem.detail ? (
        <div className="sm:col-span-2">
          <ProblemAlert detail={problem.detail} />
        </div>
      ) : null}
      <Field label="Find a coach" hint="Only coaches placed with your club. Someone missing? Ask Trivium Sports." error={searchError ?? undefined}>
        {(control) => (
          <input
            {...control}
            type="search"
            value={query}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              // Enter looks for the coach; it must not send the form.
              if (event.key === "Enter") event.preventDefault();
            }}
            placeholder="Name or email"
            className={inputClass}
          />
        )}
      </Field>
      <Field label="Coach" error={problem.fields.coachUserId}>
        {(control) => (
          <select {...control} name="coachUserId" required className={inputClass} defaultValue="">
            <option value="" disabled>
              {coaches.length === 0 ? "No placed coaches found" : "Choose a coach"}
            </option>
            {coaches.map((coach) => (
              <option key={coach.userId} value={coach.userId}>
                {personLabel(coach.displayName, coach.email)}
                {coach.displayName && coach.email ? ` (${coach.email})` : ""}
              </option>
            ))}
          </select>
        )}
      </Field>
      {venues.length > 0 ? (
        <Field label="Venue" wide error={problem.fields.locationId}>
          {(control) => (
            <select {...control} value={venueId} onChange={(event) => setVenueId(event.target.value)} className={inputClass}>
              <option value="">No venue</option>
              {venues.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      <Field label={`Starts (${zoneAbbreviation(timeZone)})`} error={problem.fields.startsAt}>
        {(control) => <input {...control} name="startsAt" type="datetime-local" required className={inputClass} />}
      </Field>
      <Field label={`Ends (${zoneAbbreviation(timeZone)})`} error={problem.fields.endsAt}>
        {(control) => <input {...control} name="endsAt" type="datetime-local" required className={inputClass} />}
      </Field>
      <Field label="Court (optional)" error={problem.fields.location}>
        {(control) => <input {...control} name="location" placeholder="Court 3" className={inputClass} />}
      </Field>
      <Field label="Activity (optional)" error={problem.fields.activityType}>
        {(control) => <input {...control} name="activityType" placeholder="Junior clinic" className={inputClass} />}
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending || coaches.length === 0} className={primaryButton}>
          {pending ? "Assigning…" : "Assign shift"}
        </button>
      </div>
    </form>
  );
}
