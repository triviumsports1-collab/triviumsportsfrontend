import type { PostStatus } from "@/lib/blog/types";

/** The blog's zone. Keep equal to TRIVIUM_BLOG_TIME_ZONE in the backend. */
export const BLOG_TIME_ZONE = "America/Phoenix";

/** "Arizona time" for the blog's own zone, otherwise the zone's name. */
export function zoneLabel(timeZone: string): string {
  return timeZone === "America/Phoenix" ? "Arizona time" : `${timeZone.replace(/_/g, " ")} time`;
}

export function dateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Now, as a value for a date and time field in another time zone. */
export function localNow(timeZone: string, now: Date, addMinutes = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now.getTime() + addMinutes * 60_000));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export const STATUS_LABEL: Record<PostStatus, string> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export function fileSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
