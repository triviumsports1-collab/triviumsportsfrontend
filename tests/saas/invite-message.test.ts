import { describe, expect, it } from "vitest";
import { expiryText, inviteMessage, mailtoHref, roleLabel, whatsappHref } from "@/lib/saas/invite-message";

const url = "https://www.triviumsports.com/invite#token=abc-DEF_123";
const invite = { url, organizationName: "Bay Club & Co", name: "Robin", expiresAt: new Date("2026-12-28T15:30:00Z") };

describe("shared invite messages", () => {
  it("uses the link exactly as the API gave it", () => {
    expect(inviteMessage(invite)).toContain(url);
    expect(inviteMessage(invite)).toContain("Bay Club & Co on Trivium Sports");
  });

  it("builds a WhatsApp link with the whole message encoded", () => {
    const href = whatsappHref(invite);
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(href.slice("https://wa.me/?text=".length))).toBe(inviteMessage(invite));
    // The fragment and ampersand must not leak out of the text parameter.
    expect(href).not.toContain("#");
    expect(href).not.toContain(" & ");
  });

  it("builds a mailto link to the recipient", () => {
    const href = mailtoHref("robin+club@example.com", invite);
    expect(href.startsWith("mailto:robin%2Bclub@example.com?subject=")).toBe(true);
    const body = new URLSearchParams(href.slice(href.indexOf("?") + 1)).get("body");
    expect(body).toBe(inviteMessage(invite));
  });

  it("gives absolute and relative expiry", () => {
    const text = expiryText(invite.expiresAt, new Date("2026-12-21T15:30:00Z"));
    expect(text).toMatch(/^Expires 2[89] Dec 2026, \d{1,2}:\d{2}\s?[AP]M \(in 7 days\)$/);
    expect(expiryText(new Date("2026-12-21T18:00:00Z"), new Date("2026-12-21T15:00:00Z"))).toContain("(in 3 hours)");
  });

  it("names club and staff roles", () => {
    expect(roleLabel("ADMIN")).toBe("Administrator");
    expect(roleLabel("TRIVIUM_FINANCE")).toBe("Finance");
  });

  it("stays clear of the public copy denylist", () => {
    const text = [inviteMessage(invite), inviteMessage({ ...invite, organizationName: null, name: null })].join(" ").toLowerCase();
    for (const word of ["eor", "employer of record", "payroll", "markup", "stripe", "visa"]) {
      expect(text).not.toContain(word);
    }
  });
});
