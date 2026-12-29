import type { PublicForm } from "@/lib/forms/questions";

/**
 * The events the site sends to Google Analytics. The parameters are fixed words chosen here, never an answer, a name,
 * an email address or a phone number. Google adds the address of the page by itself.
 */
export type SiteEvent =
  | { name: "generate_lead"; params: { form_path: "coach" | "club" | "player" } }
  | { name: "contact_submit"; params: Record<string, never> }
  | { name: "whatsapp_click" | "email_click"; params: { placement: string } }
  | { name: "guide_cta_click"; params: { guide: string; form_path: string } };

declare global {
  interface Window {
    gtag?: (command: "event", name: string, params: Record<string, string>) => void;
  }
}

/** Sends nothing where Google Analytics is not loaded: other hosts, staff pages, and visitors who block it. */
export function trackEvent({ name, params }: SiteEvent): void {
  try {
    window.gtag?.("event", name, params);
  } catch {
    // Counting must never break a form or a link.
  }
}

/** The event of a public form that the API has accepted. */
export function formSentEvent(slug: PublicForm): SiteEvent {
  switch (slug) {
    case "coach-intake":
      return { name: "generate_lead", params: { form_path: "coach" } };
    case "club-intake":
      return { name: "generate_lead", params: { form_path: "club" } };
    case "player-intake":
      return { name: "generate_lead", params: { form_path: "player" } };
    case "contact":
      return { name: "contact_submit", params: {} };
  }
}

/** The event of a followed link, or null for a link that is not counted. */
export function linkEvent(href: string, { placement, guide }: { placement?: string; guide?: string }): SiteEvent | null {
  if (href.startsWith("https://wa.me/")) return { name: "whatsapp_click", params: { placement: placement ?? "page" } };
  if (href.startsWith("mailto:")) return { name: "email_click", params: { placement: placement ?? "page" } };
  if (guide) {
    const path = new URLSearchParams(href.split("?")[1]).get("path");
    return { name: "guide_cta_click", params: { guide, form_path: path ?? "none" } };
  }
  return null;
}
