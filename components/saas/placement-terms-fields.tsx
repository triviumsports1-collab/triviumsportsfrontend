"use client";

import { useEffect, useState } from "react";
import type { PlacementTerms, RoleOption, VenueOption } from "@/lib/api/types";
import { parseMajorToMinor } from "@/lib/saas/money";
import { clubVenuesAction } from "@/lib/saas/placement-actions";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink";
const labelClass = "block text-sm font-medium text-ink";

/**
 * Club, venues, role, dates and rates for a placement form. Venues load when a club is chosen; none ticked means
 * every venue of the club. Read the values back with {@link readPlacementTerms}.
 */
export function PlacementTermsFields({
  clubs,
  roles,
  initialClub = "",
  startRequired = false,
  cardRates = false,
}: {
  clubs: { id: string; name: string }[];
  roles: RoleOption[];
  initialClub?: string;
  /** Bulk needs a start date; an invitation default may leave it to the day they accept. */
  startRequired?: boolean;
  /** Rate cards are on: they set the rates, and a typed rate only asks Finance for another one. */
  cardRates?: boolean;
}) {
  const [club, setClub] = useState(initialClub);
  const [venues, setVenues] = useState<VenueOption[] | null>(null);

  // A club chosen beforehand (the club page): load its venues once.
  useEffect(() => {
    if (!initialClub) return;
    let live = true;
    void clubVenuesAction(initialClub).then((found) => {
      if (live) setVenues(found);
    });
    return () => {
      live = false;
    };
  }, [initialClub]);

  async function choose(id: string) {
    setClub(id);
    setVenues(null);
    if (!id) return;
    setVenues(await clubVenuesAction(id));
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={`${labelClass} sm:col-span-2`}>
        Club
        <select name="organizationId" required value={club} onChange={(e) => void choose(e.target.value)} className={field}>
          <option value="">Select a club</option>
          {clubs.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
      {club ? (
        <fieldset className="sm:col-span-2">
          <legend className={labelClass}>Venues (none ticked: every venue of the club)</legend>
          {venues === null ? (
            <p className="mt-1 text-sm text-ink-muted">Loading venues…</p>
          ) : venues.length === 0 ? (
            <p className="mt-1 text-sm text-ink-muted">This club has no venues yet.</p>
          ) : (
            <div className="mt-1 flex flex-wrap gap-2">
              {venues.map((venue) => (
                <label key={venue.id} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm">
                  <input type="checkbox" name="locationIds" value={venue.id} className="size-5 accent-brand-deep" />
                  {venue.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ) : null}
      <label className={`${labelClass} sm:col-span-2`}>
        Role
        <select name="roleCode" defaultValue="" className={field}>
          <option value="">No role set</option>
          {roles.map((role) => (
            <option key={role.code} value={role.code}>
              {role.label}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        {startRequired ? "Start date" : "Start date (empty: the day they accept)"}
        <input name="startsOn" type="date" required={startRequired} className={field} />
      </label>
      <label className={labelClass}>
        End date (optional)
        <input name="endsOn" type="date" className={field} />
      </label>
      {cardRates ? (
        <details className="rounded-xl border border-line bg-canvas p-3 sm:col-span-2">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-ink">
            Rates come from the rate cards · ask for other rates
          </summary>
          <p className="mt-1 text-sm text-ink-muted">
            Leave these empty to use the rate cards. A rate typed here goes to Finance, who approve it before it is
            used.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <RateInput name="billUsd" label="Club rate asked for (USD / hour)" required={false} />
            <RateInput name="payUsd" label="Coach rate asked for (USD / hour)" required={false} />
          </div>
        </details>
      ) : (
        <>
          <RateInput name="billUsd" label="Club bill rate (USD / hour)" required />
          <RateInput name="payUsd" label="Coach pay rate (USD / hour)" required />
        </>
      )}
      <label className={`${labelClass} sm:col-span-2`}>
        Staff notes (optional, never shown to the coach or club)
        <input name="notes" maxLength={1000} className={field} />
      </label>
    </div>
  );
}

function RateInput({ name, label, required }: { name: string; label: string; required: boolean }) {
  return (
    <label className={labelClass}>
      {label}
      <input name={name} type="number" min={0} step="0.01" required={required} className={field} />
    </label>
  );
}

/** An hourly rate in minor units; undefined when left empty. */
export function readRate(data: FormData, key: string): number | undefined {
  const value = String(data.get(key) ?? "").trim();
  if (!value) return undefined;
  return parseMajorToMinor(value) ?? undefined;
}

export function readPlacementTerms(data: FormData): PlacementTerms {
  const text = (key: string) => String(data.get(key) ?? "").trim();
  return {
    organizationId: text("organizationId"),
    locationIds: data.getAll("locationIds").map(String),
    roleCode: text("roleCode") || undefined,
    startsOn: text("startsOn") || undefined,
    endsOn: text("endsOn") || undefined,
    billCentsPerHour: readRate(data, "billUsd"),
    payCentsPerHour: readRate(data, "payUsd"),
    notes: text("notes") || undefined,
  };
}
