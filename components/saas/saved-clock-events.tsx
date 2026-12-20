"use client";

import { useState } from "react";
import type { SavedClockEvent } from "@/lib/saas/clock-queue";
import { formatInZone } from "@/lib/saas/time-format";

/** What is waiting on this phone, and the two things a coach can do about it. */
export function SavedClockEvents({
  events,
  problem,
  sending,
  onSend,
  onDiscard,
}: {
  events: SavedClockEvent[];
  problem: string | null;
  sending: boolean;
  onSend: () => void;
  onDiscard: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div role="status" className="grid gap-2 rounded-xl border border-line bg-canvas p-3 text-sm">
      <p className="font-medium">Saved on this phone, not sent yet</p>
      <ul className="grid gap-1">
        {events.map((event) => (
          <li key={event.id}>
            {event.kind === "in" ? "Clock in" : "Clock out"} · {event.venueName} ·{" "}
            {formatInZone(event.occurredAt, event.timeZone)}
          </li>
        ))}
      </ul>
      {problem ? (
        <p className="text-red-700">
          {problem} You can discard this and enter the hours by hand below.
        </p>
      ) : (
        <p className="text-ink-muted">
          It is sent when you are back online with this page open. The club will see that it was saved without signal.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={sending}
          onClick={onSend}
          className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
        >
          {sending ? "Sending…" : "Send now"}
        </button>
        <button
          type="button"
          disabled={sending}
          onClick={() => (confirming ? onDiscard() : setConfirming(true))}
          className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
        >
          {confirming ? "Yes, discard these times" : "Discard"}
        </button>
      </div>
    </div>
  );
}
