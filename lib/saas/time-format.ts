/** Display helpers for coach hours. Times are shown in the venue's own time zone, with its abbreviation. */

export function formatInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export function formatTimeInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

/** "Dec 28, 2026" for a calendar day such as "2026-12-28". A day has no time zone, so none can shift it. */
export function formatDate(day: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "medium" }).format(new Date(`${day}T00:00:00Z`));
}

/** "Dec 14 – Dec 27, 2026"; both years when they differ; one date when both days are the same. */
export function formatDateRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${formatDate(from)} – ${formatDate(to)}`;
  return `${formatDate(from).replace(/, \d+$/, "")} – ${formatDate(to)}`;
}

/** "From Dec 1, 2026, no end date" or "Dec 1, 2026 – Mar 3, 2027", for a placement. */
export function placementDates(row: { startsOn?: string | null; endsOn?: string | null }): string {
  if (!row.startsOn) return row.endsOn ? `Until ${formatDate(row.endsOn)}` : "No dates set";
  return row.endsOn ? formatDateRange(row.startsOn, row.endsOn) : `From ${formatDate(row.startsOn)}, no end date`;
}

/** "Mon": the weekday an instant falls on at the venue. */
export function formatWeekdayInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(new Date(iso));
}

/** "Oct 10, 9:00 AM – 11:30 AM EDT". The zone is said twice only when the clocks change in between. */
export function formatSpanInZone(startIso: string, endIso: string, timeZone: string): string {
  const start = formatInZone(startIso, timeZone);
  const end = formatTimeInZone(endIso, timeZone);
  const zone = end.slice(end.lastIndexOf(" "));
  return `${start.endsWith(zone) ? start.slice(0, -zone.length) : start} – ${end}`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** "Oct 10, 10:00 PM – 2:00 AM EDT · 4 h" for timed rows; "Oct 1 – Oct 2, 2026 · 1 h 30 min" otherwise. */
export function describeHours(row: {
  periodStart: string;
  periodEnd: string;
  minutesWorked: number;
  startedAt?: string | null;
  endedAt?: string | null;
  timeZone?: string | null;
  breakMinutes?: number;
}): string {
  if (row.startedAt && row.endedAt && row.timeZone) {
    const breakText = row.breakMinutes ? ` (after ${row.breakMinutes} min break)` : "";
    return `${formatSpanInZone(row.startedAt, row.endedAt, row.timeZone)} · ${formatDuration(row.minutesWorked)}${breakText}`;
  }
  return `${formatDateRange(row.periodStart, row.periodEnd)} · ${formatDuration(row.minutesWorked)}`;
}

/** U.S. zones first, then the rest of the IANA region zones. Call on the server. */
export function timeZoneOptions(): string[] {
  const common = [
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Phoenix",
    "America/Los_Angeles",
    "America/Anchorage",
    "Pacific/Honolulu",
  ];
  const supported = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return [...common, ...supported.filter((zone) => zone.includes("/") && !common.includes(zone))];
}
