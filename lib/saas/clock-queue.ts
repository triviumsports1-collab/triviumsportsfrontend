"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clockInAction, clockOutAction } from "@/lib/saas/actions";

/**
 * Clock events saved on this phone while it has no signal (trivium.time.offline-clock.enabled).
 * Kept in IndexedDB so they survive a closed tab. Each carries the id it was first tried with, so sending
 * one twice never makes two. No location is ever saved here.
 */
export type SavedClockEvent = {
  /** The clientEventId; also the key. */
  id: string;
  userId: string;
  kind: "in" | "out";
  /** When the coach tapped, by this phone's clock. */
  occurredAt: string;
  venueName: string;
  timeZone: string;
  placementId?: string;
  locationId?: string;
  qrToken?: string;
  /** Clock-out of a clock the server knows. */
  sessionId?: string;
  /** Clock-out of a clock-in that is itself still waiting here. */
  afterEventId?: string;
  breakMinutes?: number;
  notes?: string;
};

const DB = "trivium-clock";
const STORE = "events";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolves only when the write is safely on disk. */
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

async function load(userId: string): Promise<SavedClockEvent[]> {
  const all = await run<SavedClockEvent[]>("readonly", (store) => store.getAll());
  return all.filter((event) => event.userId === userId).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

export type SendResult = "sent" | "offline" | "refused";

/** This person's saved events. Another person's events on a shared phone are neither shown nor sent. */
export function useClockQueue(userId: string, enabled: boolean, onSent: () => void) {
  const [events, setEvents] = useState<SavedClockEvent[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    const saved = await load(userId);
    setEvents(saved);
    return saved;
  }, [userId]);

  const save = useCallback(
    async (event: SavedClockEvent) => {
      await run("readwrite", (store) => store.put(event));
      await refresh();
    },
    [refresh],
  );

  const discardAll = useCallback(async () => {
    for (const event of await load(userId)) {
      await run("readwrite", (store) => store.delete(event.id));
    }
    setProblem(null);
    await refresh();
  }, [refresh, userId]);

  /** Sends in order and stops at the first one that does not go through. */
  const send = useCallback(async (): Promise<SendResult> => {
    if (busy.current) return "offline";
    busy.current = true;
    setSending(true);
    let sent = 0;
    try {
      for (let next = (await load(userId))[0]; next; next = (await load(userId))[0]) {
        const times = { occurredAt: next.occurredAt, sentAt: new Date().toISOString() };
        let result;
        try {
          if (next.kind === "in") {
            result = await clockInAction({
              placementId: next.placementId ?? "",
              locationId: next.locationId ?? "",
              clientEventId: next.id,
              qrToken: next.qrToken,
              ...times,
            });
          } else {
            result = await clockOutAction(next.sessionId ?? "", {
              clientEventId: next.id,
              breakMinutes: next.breakMinutes ?? 0,
              notes: next.notes,
              ...times,
            });
          }
        } catch {
          return "offline";
        }
        // Signed out meanwhile: the action redirects to the sign-in page and gives nothing back.
        if (!result) return "offline";
        if (!result.ok) {
          setProblem(result.problem?.detail ?? "This could not be sent");
          return "refused";
        }
        if (next.kind === "in") {
          const id = next.id;
          const follower = (await load(userId)).find((event) => event.afterEventId === id);
          if (follower) {
            await run("readwrite", (store) => store.put({ ...follower, sessionId: result.id, afterEventId: undefined }));
          }
        }
        const done = next.id;
        await run("readwrite", (store) => store.delete(done));
        sent += 1;
      }
      setProblem(null);
      return "sent";
    } finally {
      busy.current = false;
      setSending(false);
      await refresh();
      if (sent > 0) onSent();
    }
  }, [onSent, refresh, userId]);

  useEffect(() => {
    if (!enabled || typeof indexedDB === "undefined") return;
    const start = async () => {
      const waiting = await refresh();
      if (waiting.length > 0 && navigator.onLine) await send();
    };
    const go = () => void start().catch(() => undefined);
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [enabled, refresh, send]);

  return { events, problem, sending, save, send, discardAll };
}
