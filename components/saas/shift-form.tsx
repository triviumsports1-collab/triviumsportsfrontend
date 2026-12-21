"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { ClubCoachOption } from "@/lib/api/types";
import { assignShiftAction } from "@/lib/saas/actions";
import { personLabel } from "@/lib/saas/labels";
import { searchClubCoachesAction } from "@/lib/saas/lookup-actions";
import { zoneAbbreviation, zonedLocalToIso } from "@/lib/saas/zoned-time";

export type ShiftVenue = { id: string; name: string; timeZone: string };

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3";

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
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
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
    if (!coach) {
      setDetail("Choose a coach");
      return;
    }
    setPending(true);
    const result = await assignShiftAction({
      organizationId,
      coachUserId: coach.userId,
      placementId: coach.placementId ?? undefined,
      locationId: venueId || undefined,
      startsAt: zonedLocalToIso(String(data.get("startsAt")), timeZone),
      endsAt: zonedLocalToIso(String(data.get("endsAt")), timeZone),
      location: String(data.get("location") ?? ""),
      activityType: String(data.get("activityType") ?? ""),
    });
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Could not assign the shift");
      setFields(result.fieldErrors ?? {});
      return;
    }
    form.reset();
    setDetail(null);
    setFields({});
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
      <ProblemAlert detail={detail} fieldErrors={fields} />
      <label className="text-sm font-medium">
        Find a coach
        <input
          type="search"
          value={query}
          onChange={(event) => search(event.target.value)}
          placeholder="Name or email"
          className={field}
        />
      </label>
      <label className="text-sm font-medium">
        Coach
        <select name="coachUserId" required className={field} defaultValue="">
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
      </label>
      {searchError ? <p className="text-sm text-red-700 sm:col-span-2">{searchError}</p> : null}
      <p className="text-sm text-ink-muted sm:col-span-2">
        Only coaches placed with your club can be scheduled. Ask Trivium Sports to place a coach who is missing.
      </p>
      {venues.length > 0 ? (
        <label className="text-sm font-medium sm:col-span-2">
          Venue
          <select value={venueId} onChange={(event) => setVenueId(event.target.value)} className={field}>
            <option value="">No venue</option>
            {venues.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="text-sm font-medium">
        Starts ({zoneAbbreviation(timeZone)})
        <input name="startsAt" type="datetime-local" required className={field} />
      </label>
      <label className="text-sm font-medium">
        Ends ({zoneAbbreviation(timeZone)})
        <input name="endsAt" type="datetime-local" required className={field} />
      </label>
      <label className="text-sm font-medium">
        Court
        <input name="location" placeholder="Court 3" className={field} />
      </label>
      <label className="text-sm font-medium">
        Activity
        <input name="activityType" placeholder="Junior clinic" className={field} />
      </label>
      <button
        type="submit"
        disabled={pending || coaches.length === 0}
        className="min-h-12 rounded-full bg-brand px-5 font-semibold text-ink disabled:opacity-60 sm:col-span-2"
      >
        {pending ? "Assigning…" : "Assign shift"}
      </button>
    </form>
  );
}
