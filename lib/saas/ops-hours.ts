import type { TimeException } from "@/lib/api/types";
import { answeredBy } from "@/lib/saas/review-thread";

/** The parts of the hours queue: what Trivium has to do, and what it only watches. */
export type HoursQueue = { attention: TimeException[]; asked: TimeException[]; waiting: TimeException[] };

export function splitQueue(items: readonly TimeException[]): HoursQueue {
  const queue: HoursQueue = { attention: [], asked: [], waiting: [] };
  for (const item of items) {
    if (item.kind === "AWAITING_ANSWER") queue.asked.push(item);
    // An entry the club answered, or Trivium took back, waits for Trivium and not for the club.
    else if (item.kind === "WAITING" && item.entry?.turn !== "TRIVIUM") queue.waiting.push(item);
    else queue.attention.push(item);
  }
  return queue;
}

export function answeredSide(item: TimeException): "CLUB" | "COACH" | null {
  return item.entry ? answeredBy(item.entry) : null;
}
