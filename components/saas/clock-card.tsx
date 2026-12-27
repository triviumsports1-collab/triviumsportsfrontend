"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FlagBadges } from "@/components/saas/flag-badges";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { SavedClockEvents } from "@/components/saas/saved-clock-events";
import { clockInAction, clockOutAction, setLocationConsentAction } from "@/lib/saas/actions";
import { useClockQueue, type SavedClockEvent } from "@/lib/saas/clock-queue";
import { readPositionOnce } from "@/lib/saas/geolocation";
import type { ClockSession, CoachVenue, LocationConsent } from "@/lib/api/types";
import { formatInZone } from "@/lib/saas/time-format";
import { inputClass } from "@/components/saas/field";
import { outlineButton } from "@/lib/ui-classes";

export type ClockPlacementOption = { placementId: string; label: string };

const MAX_HOURS = 16;

function newEventId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

/** Null when the request could not reach the server: no signal, or it dropped on the way. */
async function online<T>(work: () => Promise<T>): Promise<T | null> {
  if (!navigator.onLine) return null;
  try {
    return (await work()) ?? null;
  } catch {
    return null;
  }
}

function elapsedText(fromIso: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Clock in / clock out. Clocking out creates a draft entry the coach checks and submits below.
 * Where the venue asks for it (and only with the coach's consent) one location reading is taken at
 * clock in and one at clock out; nothing is tracked in between.
 *
 * With `offline` on, a tap that cannot reach the server is saved on the phone and sent later.
 */
export function ClockCard({
  placements,
  venues,
  current: serverClock,
  consent,
  qr,
  userId,
  offline,
}: {
  placements: ClockPlacementOption[];
  venues: CoachVenue[];
  current: ClockSession | null;
  consent: LocationConsent | null;
  /** From a scanned venue QR link (`?venue=…&qr=…`). */
  qr: { venueId: string; token: string } | null;
  /** Whose saved clock events to show and send. */
  userId: string;
  offline: boolean;
}) {
  const router = useRouter();
  const refreshPage = useCallback(() => router.refresh(), [router]);
  const queue = useClockQueue(userId, offline, refreshPage);
  const savedIn = queue.events.find((event) => event.kind === "in");
  const savedOut = queue.events.find((event) => event.kind === "out");
  // A clock-in still waiting on the phone runs like any other clock.
  const current = useMemo<ClockSession | null>(
    () =>
      serverClock ??
      (savedIn
        ? {
            id: "",
            organizationId: "",
            placementId: savedIn.placementId ?? "",
            locationId: savedIn.locationId ?? "",
            locationName: savedIn.venueName,
            shiftId: null,
            startedAt: savedIn.occurredAt,
            endedAt: null,
            timeZone: savedIn.timeZone,
            status: "OPEN",
            timesheetId: null,
            version: 0,
            flags: [],
          }
        : null),
    [serverClock, savedIn],
  );
  const clockVenues = useMemo(() => venues.filter((venue) => venue.clockEnabled), [venues]);
  const clockPlacements = placements.filter((placement) =>
    clockVenues.some((venue) => venue.placementId === placement.placementId),
  );
  const qrVenue = qr ? clockVenues.find((venue) => venue.locationId === qr.venueId) : undefined;
  const [placementId, setPlacementId] = useState(qrVenue?.placementId ?? clockPlacements[0]?.placementId ?? "");
  const [locationId, setLocationId] = useState(qrVenue?.locationId ?? "");
  const placementVenues = clockVenues.filter((venue) => venue.placementId === placementId);
  const venue = placementVenues.find((item) => item.locationId === locationId) ?? placementVenues[0];
  const [now, setNow] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [inEventId, setInEventId] = useState(newEventId);
  const [outEventId, setOutEventId] = useState(newEventId);
  const [differentEnd, setDifferentEnd] = useState(false);
  const [endOffsets, setEndOffsets] = useState<string[] | null>(null);
  const [endOffset, setEndOffset] = useState<string | undefined>(undefined);
  const needsLocation = clockVenues.some((item) => item.locationCheck);

  useEffect(() => {
    if (!current) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [current]);

  if (clockPlacements.length === 0 && !current) return null;

  const running = current && (current.status === "OPEN" || current.status === "NEEDS_CLOCK_OUT");
  const tooLong =
    current !== null &&
    (current.status !== "OPEN" ||
      (now !== null && now - new Date(current.startedAt).getTime() > MAX_HOURS * 3600 * 1000));
  const askEnd = tooLong || differentEnd;

  /** Keeps a tap that could not be sent. */
  async function keep(event: SavedClockEvent): Promise<boolean> {
    if (!offline) {
      setDetail("No connection. Try again when you have signal, or enter your hours later.");
      return false;
    }
    try {
      await queue.save(event);
      return true;
    } catch {
      setDetail("This phone could not save it. Note the time and enter your hours by hand.");
      return false;
    }
  }

  async function clockIn() {
    if (!venue) return;
    const occurredAt = new Date().toISOString();
    setPending(true);
    setDetail(null);
    setMessage(null);
    const reading = venue.locationCheck && consent?.granted ? await readPositionOnce() : {};
    const event = {
      placementId: venue.placementId,
      locationId: venue.locationId,
      qrToken: qr && qr.venueId === venue.locationId ? qr.token : undefined,
    };
    const result = await online(() => clockInAction({ ...event, clientEventId: inEventId, ...reading }));
    if (!result) {
      const kept = await keep({
        ...event,
        id: inEventId,
        userId,
        kind: "in",
        occurredAt,
        venueName: venue.name,
        timeZone: venue.timeZone,
      });
      setPending(false);
      if (kept) setInEventId(newEventId());
      return;
    }
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Could not clock in");
      setFields(result.fieldErrors ?? {});
      return;
    }
    setInEventId(newEventId());
    if (qr) router.replace("/dashboard/coach/timesheets");
    router.refresh();
  }

  async function clockOut(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current) return;
    const data = new FormData(event.currentTarget);
    const occurredAt = new Date().toISOString();
    const usesReading = !askEnd && navigator.onLine && clockVenues.some((item) => item.locationId === current.locationId && item.locationCheck);
    setPending(true);
    setDetail(null);
    const reading = usesReading && consent?.granted ? await readPositionOnce() : {};
    const endDate = String(data.get("endDate") ?? "");
    const endTime = String(data.get("endTime") ?? "");
    const details = {
      breakMinutes: Number(data.get("breakMinutes") || 0),
      notes: String(data.get("notes") ?? "") || undefined,
    };
    // Without an id the clock-in is still on this phone, so the clock-out has to follow it.
    const result = current.id
      ? await online(() =>
          clockOutAction(current.id, {
            ...details,
            clientEventId: outEventId,
            endedAtLocal: askEnd ? `${endDate}T${endTime}` : undefined,
            endOffset: askEnd ? endOffset : undefined,
            reason: askEnd ? String(data.get("reason") ?? "") : undefined,
            ...reading,
          }),
        )
      : null;
    if (!result) {
      if (askEnd) {
        setPending(false);
        setDetail("Entering a different end time needs a connection. Try again when you have signal.");
        return;
      }
      const kept = await keep({
        ...details,
        id: outEventId,
        userId,
        kind: "out",
        occurredAt,
        venueName: current.locationName ?? "your venue",
        timeZone: current.timeZone,
        sessionId: current.id || undefined,
        afterEventId: current.id ? undefined : savedIn?.id,
      });
      setPending(false);
      if (kept) {
        setOutEventId(newEventId());
        if (navigator.onLine) await queue.send();
      }
      return;
    }
    setPending(false);
    if (!result.ok) {
      const offsets = result.problem?.ambiguousOffsets;
      if (offsets && offsets.length > 1) setEndOffsets(offsets);
      setDetail(result.problem?.detail ?? "Could not clock out");
      setFields(result.fieldErrors ?? {});
      if (result.problem?.field === "endedAtLocal") setDifferentEnd(true);
      return;
    }
    setOutEventId(newEventId());
    setDifferentEnd(false);
    setEndOffsets(null);
    setMessage("Clocked out. Your hours are saved as a draft below: check them, then submit.");
    router.refresh();
  }

  async function setConsent(granted: boolean) {
    setPending(true);
    const result = await setLocationConsentAction(granted);
    setPending(false);
    if (!result.ok) setDetail(result.problem?.detail ?? "Could not save your choice");
    router.refresh();
  }

  return (
    <section aria-labelledby="clock-heading" className="grid gap-3 rounded-2xl border border-line bg-white p-4">
      <h2 id="clock-heading" className="text-lg font-semibold">
        Clock
      </h2>
      <ProblemAlert detail={detail} fieldErrors={fields} />
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}

      {queue.events.length > 0 ? (
        <SavedClockEvents
          events={queue.events}
          problem={queue.problem}
          sending={queue.sending}
          onSend={() =>
            void queue.send().then((outcome) => {
              setDetail(outcome === "offline" ? "Still no connection. Nothing is lost; try again later." : null);
            })
          }
          onDiscard={() => void queue.discardAll()}
        />
      ) : null}

      {savedOut ? null : current && (running || current.status === "ABANDONED") ? (
        <form onSubmit={clockOut} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className="text-sm text-ink-muted">
              Clocked in at {current.locationName ?? "your venue"} since {formatInZone(current.startedAt, current.timeZone)}.
              {current.status === "OPEN" ? "" : " This clock was left running: enter the time you actually finished."}
            </p>
            <p className="font-mono text-3xl tabular-nums" aria-live="off">
              {now === null ? "–:––:––" : elapsedText(current.startedAt, now)}
            </p>
            <FlagBadges flags={current.flags} />
          </div>
          <label className="text-sm font-medium">
            Unpaid break (minutes)
            <input
              name="breakMinutes"
              type="number"
              min={0}
              max={600}
              defaultValue={0}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium">
            Notes (optional)
            <input name="notes" maxLength={2000} className={inputClass} />
          </label>
          {!tooLong ? (
            <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={differentEnd}
                onChange={(event) => setDifferentEnd(event.target.checked)}
                className="size-5"
              />
              I finished at a different time
            </label>
          ) : null}
          {askEnd ? (
            <>
              <p className="text-sm text-ink-muted sm:col-span-2">
                Times as the clock showed at the venue ({current.timeZone.replaceAll("_", " ")}).
              </p>
              <label className="text-sm font-medium">
                End date
                <input name="endDate" type="date" required className={inputClass} />
              </label>
              <label className="text-sm font-medium">
                End time
                <input name="endTime" type="time" required className={inputClass} />
              </label>
              {endOffsets ? (
                <fieldset className="grid gap-2 rounded-xl border border-line p-3 text-sm sm:col-span-2">
                  <legend className="px-1 font-medium">That time happened twice that night. Which one?</legend>
                  {endOffsets.map((offset, index) => (
                    <label key={offset} className="flex min-h-11 items-center gap-2">
                      <input
                        type="radio"
                        name="endOffset"
                        value={offset}
                        checked={endOffset === offset}
                        onChange={() => setEndOffset(offset)}
                      />
                      {index === 0 ? "The first time" : "The second time"} <span className="text-ink-muted">UTC{offset}</span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              <label className="text-sm font-medium sm:col-span-2">
                Why the end time differs (the club will see this)
                <input
                  name="reason"
                  required
                  minLength={3}
                  maxLength={255}
                  className={inputClass}
                />
              </label>
            </>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="min-h-12 rounded-full bg-ink px-6 text-base font-semibold text-white disabled:opacity-60 sm:justify-self-start"
          >
            {pending ? "Saving…" : "Clock out"}
          </button>
        </form>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {clockPlacements.length === 1 && placementVenues.length === 1 ? (
            <p className="sm:col-span-2">
              <span className="font-medium">{venue?.name}</span>
              <span className="text-ink-muted"> · {clockPlacements[0].label}</span>
            </p>
          ) : (
            <>
              <label className="text-sm font-medium">
                Club
                <select
                  value={placementId}
                  onChange={(event) => {
                    setPlacementId(event.target.value);
                    setLocationId("");
                  }}
                  className={inputClass}
                >
                  {clockPlacements.map((item) => (
                    <option key={item.placementId} value={item.placementId}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Venue
                <select
                  value={venue?.locationId ?? ""}
                  onChange={(event) => setLocationId(event.target.value)}
                  className={inputClass}
                >
                  {placementVenues.map((item) => (
                    <option key={item.locationId} value={item.locationId}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {venue?.qrRequired && !(qr && qr.venueId === venue.locationId) ? (
            <p className="text-sm text-ink-muted sm:col-span-2">
              This venue asks you to scan its QR code to clock in. You can still clock in without it; the club will see
              that no code was scanned.
            </p>
          ) : null}
          {qr && qr.venueId === venue?.locationId ? (
            <p className="text-sm sm:col-span-2">Venue code scanned. Ready to clock in.</p>
          ) : null}
          <button
            type="button"
            disabled={pending || !venue}
            onClick={clockIn}
            className="min-h-12 rounded-full bg-brand px-6 text-base font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
          >
            {pending ? "Clocking in…" : "Clock in"}
          </button>
        </div>
      )}

      {needsLocation && consent ? (
        <details className="rounded-xl border border-line p-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">
            Location check: {consent.granted ? "you have opted in" : "you have not opted in"}
          </summary>
          <div className="grid gap-2 pt-2 text-ink-muted">
            <p>
              Some venues ask for one location reading when you clock in and one when you clock out, to confirm you were
              at the venue. Only the distance to the venue is kept, never your position, and nothing is tracked in
              between. Saying no never stops you from recording hours; the club just sees that the location was not
              checked.
            </p>
            <div>
              <button
                type="button"
                disabled={pending}
                onClick={() => setConsent(!consent.granted)}
                className={outlineButton}
              >
                {consent.granted ? "Withdraw consent" : "Allow location check"}
              </button>
            </div>
          </div>
        </details>
      ) : null}
    </section>
  );
}
