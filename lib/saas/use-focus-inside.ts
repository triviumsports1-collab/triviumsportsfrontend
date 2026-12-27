"use client";

import { useEffect, useRef } from "react";

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

/**
 * For a panel that covers the page: focus moves into it, Tab stays inside, and focus returns to where it was when the
 * panel closes. Dialogs made with `Modal` get this from the browser.
 */
export function useFocusInside<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const before = document.activeElement;
    const panel = ref.current;
    panel?.focus();
    function keepInside(event: KeyboardEvent) {
      if (event.key !== "Tab" || !panel) return;
      const stops = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.offsetParent !== null);
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (!first || !last) return;
      const at = document.activeElement;
      if (event.shiftKey && (at === first || at === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        first.focus();
      }
    }
    panel?.addEventListener("keydown", keepInside);
    return () => {
      panel?.removeEventListener("keydown", keepInside);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return ref;
}
