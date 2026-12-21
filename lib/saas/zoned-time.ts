/**
 * Turns a wall-clock time typed for a venue ("2026-10-01T15:00" in America/Chicago) into an instant, whatever zone
 * the browser is in. A time that does not exist (clocks jumping forward) moves forward by the gap; a time that
 * happens twice takes the first one.
 */
export function zonedLocalToIso(local: string, timeZone: string): string {
  const [datePart, timePart = "00:00"] = local.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  // Two passes settle the offset around daylight-saving changes.
  let guess = wall - offsetMillis(wall, timeZone);
  guess = wall - offsetMillis(guess, timeZone);
  return new Date(guess).toISOString();
}

/** How far the zone's wall clock is ahead of UTC at the given instant. */
function offsetMillis(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The zone's short name for a label, e.g. "CDT". */
export function zoneAbbreviation(timeZone: string, at = new Date()): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value ?? timeZone
  );
}
