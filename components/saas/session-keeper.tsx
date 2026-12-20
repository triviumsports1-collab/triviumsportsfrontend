"use client";

import { useEffect } from "react";

/** When the shared session runs out, in this device's clock. Not a secret; tabs use it to take turns. */
const EXPIRES_KEY = "ts_session_expires";
const RENEW_BELOW_MS = 5 * 60_000;
const CHECK_EVERY_MS = 30_000;
const ACTIVITY = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

function storedExpiry(): number {
  try {
    return Number(localStorage.getItem(EXPIRES_KEY)) || 0;
  } catch {
    return 0;
  }
}

function storeExpiry(value: number) {
  try {
    localStorage.setItem(EXPIRES_KEY, String(value));
  } catch {
    // Storage blocked: each tab then renews on its own, still one at a time.
  }
}

/**
 * Keeps the session open while someone is using the page. Without activity it runs out as before.
 * Browsers without the Web Locks API do not renew: two tabs renewing at once would sign the user out.
 */
export function SessionKeeper({ expiresInSeconds }: { expiresInSeconds: number }) {
  useEffect(() => {
    if (!navigator.locks) {
      return;
    }
    let expiresAt = Date.now() + expiresInSeconds * 1000;
    let active = true;
    let ended = false;
    storeExpiry(Math.max(expiresAt, storedExpiry()));

    const due = () => {
      expiresAt = Math.max(expiresAt, storedExpiry());
      const left = expiresAt - Date.now();
      return left > 0 && left < RENEW_BELOW_MS;
    };

    async function check() {
      if (ended || !active || !due()) {
        return;
      }
      await navigator.locks.request("ts-session-renew", { ifAvailable: true }, async (lock) => {
        if (!lock || !due()) {
          return;
        }
        const response = await fetch("/api/session/refresh", { method: "POST", cache: "no-store" }).catch(() => null);
        if (response?.ok) {
          const body = (await response.json().catch(() => null)) as { expiresIn?: number } | null;
          expiresAt = Date.now() + (body?.expiresIn ?? 900) * 1000;
          storeExpiry(expiresAt);
          active = false;
        } else if (response?.status === 401) {
          ended = true;
        }
      });
    }

    const markActive = () => {
      active = true;
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        active = true;
        void check();
      }
    };
    ACTIVITY.forEach((name) => window.addEventListener(name, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    return () => {
      ACTIVITY.forEach((name) => window.removeEventListener(name, markActive));
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [expiresInSeconds]);

  return null;
}
