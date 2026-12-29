"use client";

import { useEffect } from "react";
import { linkEvent, trackEvent } from "@/lib/analytics/events";

/**
 * Counts followed WhatsApp, email and guide links with one listener, so the pages stay Server Components. The nearest
 * `data-placement` says where a link is, and `data-guide-cta` marks the closing link of a guide.
 */
export function LinkTracking() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link) return;
      const found = linkEvent(link.getAttribute("href") ?? "", {
        placement: link.closest<HTMLElement>("[data-placement]")?.dataset.placement,
        guide: link.closest<HTMLElement>("[data-guide-cta]")?.dataset.guideCta,
      });
      if (found) trackEvent(found);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
