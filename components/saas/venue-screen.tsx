"use client";

import { useEffect, useState } from "react";

const KEY = "ts_venue_screen";

type Code = { venueName: string; qrSvg: string; refreshInSeconds: number };
type State = { kind: "loading" } | { kind: "none" } | { kind: "unreachable" } | { kind: "code"; code: Code; stale: boolean };

/**
 * The key arrives after '#', which browsers never send to a server. It is moved out of the address bar and
 * kept on this device, so the tablet comes back by itself after a restart.
 */
function takeKey(): string | null {
  const fromLink = window.location.hash.slice(1);
  try {
    if (fromLink) {
      localStorage.setItem(KEY, fromLink);
      window.history.replaceState(null, "", window.location.pathname);
      return fromLink;
    }
    return localStorage.getItem(KEY);
  } catch {
    return fromLink || null;
  }
}

export function VenueScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const key = takeKey();

    async function tick() {
      let wait = 5;
      const response = key
        ? await fetch("/api/v1/venue-screen/code", {
            method: "POST",
            headers: { "X-Screen-Key": key },
            cache: "no-store",
            credentials: "omit",
          }).catch(() => null)
        : undefined;
      if (stopped) return;
      if (response?.ok) {
        const code = (await response.json()) as Code;
        if (stopped) return;
        setState({ kind: "code", code, stale: false });
        wait = Math.max(code.refreshInSeconds, 1);
      } else if (response === undefined || response?.status === 404) {
        setState({ kind: "none" });
        wait = 60;
      } else {
        // No connection: an old code would only confuse people, so it is hidden until the next one arrives.
        setState((now) => (now.kind === "code" ? { ...now, stale: true } : { kind: "unreachable" }));
      }
      timer = window.setTimeout(() => void tick(), wait * 1000);
    }
    void tick();

    // Keeps the tablet from dimming, where the browser allows it.
    const stayAwake = () => {
      if (document.visibilityState === "visible" && "wakeLock" in navigator) {
        navigator.wakeLock.request("screen").catch(() => undefined);
      }
    };
    stayAwake();
    document.addEventListener("visibilitychange", stayAwake);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", stayAwake);
    };
  }, []);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-white px-4 py-8 text-center text-ink">
      {state.kind === "code" ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">{state.code.venueName}</h1>
          <p className="text-lg text-ink-muted">Scan with your phone camera to check in</p>
          {state.stale ? (
            <p role="status" className="grid aspect-square w-full max-w-md place-items-center rounded-2xl border border-line p-6 text-lg">
              No connection. A new code appears as soon as it is back.
            </p>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- inline data URL, not an optimisable asset
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(state.code.qrSvg)}`}
              alt="Check-in QR code"
              className="aspect-square w-full max-w-md rounded-2xl border border-line"
            />
          )}
          <p className="text-sm text-ink-muted">The code changes every 30 seconds.</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Venue check-in</h1>
          <p role="status" className="max-w-sm text-ink-muted">
            {state.kind === "loading"
              ? "Loading…"
              : state.kind === "unreachable"
                ? "No connection to the check-in service. Trying again every few seconds."
                : "This screen is not set up, or its link was replaced. Open the newest link from your venue settings."}
          </p>
        </>
      )}
    </main>
  );
}
