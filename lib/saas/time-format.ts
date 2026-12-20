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

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** "Oct 10, 10:00 PM EDT – 2:00 AM EDT · 4 h" for timed rows; "2026-10-01 → 2026-10-02 · 90 min" otherwise. */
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
    return `${formatInZone(row.startedAt, row.timeZone)} – ${formatTimeInZone(row.endedAt, row.timeZone)} · ${formatDuration(row.minutesWorked)}${breakText}`;
  }
  return `${row.periodStart} → ${row.periodEnd} · ${row.minutesWorked} min`;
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
