import { afterEach, describe, expect, it, vi } from "vitest";
import { formSentEvent, linkEvent, trackEvent } from "@/lib/analytics/events";
import { PUBLIC_FORMS } from "@/lib/forms/questions";
import { whatsappUrl } from "@/lib/site";

describe("analytics events", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("names the event of each public form", () => {
    expect(PUBLIC_FORMS.map(formSentEvent)).toEqual([
      { name: "generate_lead", params: { form_path: "coach" } },
      { name: "generate_lead", params: { form_path: "club" } },
      { name: "generate_lead", params: { form_path: "player" } },
      { name: "contact_submit", params: {} },
    ]);
  });

  it("counts contact links with their place, never with the address or number", () => {
    expect(linkEvent(whatsappUrl(), { placement: "float" })).toEqual({ name: "whatsapp_click", params: { placement: "float" } });
    expect(linkEvent("mailto:someone@example.com", {})).toEqual({ name: "email_click", params: { placement: "page" } });
  });

  it("counts the closing link of a guide and no other page link", () => {
    expect(linkEvent("/get-started?path=club", { guide: "how-to-hire-a-tennis-pro" })).toEqual({
      name: "guide_cta_click",
      params: { guide: "how-to-hire-a-tennis-pro", form_path: "club" },
    });
    expect(linkEvent("/coaches", { guide: "a-guide" })).toEqual({ name: "guide_cta_click", params: { guide: "a-guide", form_path: "none" } });
    expect(linkEvent("/get-started?path=club", { placement: "footer" })).toBeNull();
  });

  it("does nothing without Google Analytics, and never throws", () => {
    vi.stubGlobal("window", {});
    expect(() => trackEvent(formSentEvent("contact"))).not.toThrow();
    vi.stubGlobal("window", { gtag: () => { throw new Error("blocked"); } });
    expect(() => trackEvent(formSentEvent("contact"))).not.toThrow();
  });
});
