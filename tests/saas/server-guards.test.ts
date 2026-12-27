import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ token: "token" as string | undefined }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ readAccessToken: async () => session.token }));
vi.mock("@/lib/api/spring-base", () => ({ resolveSpringBase: () => "http://api.test" }));

import { actionFetch, getMe, requireArea, requirePage } from "@/lib/api/server";

const api = vi.fn<(url: string) => Promise<Response>>();
let me: () => Response;

function signedInAs(role: string, extra: object = {}) {
  me = () => Response.json({ email: "a@b.test", role, features: {}, memberships: [], ...extra });
}

beforeEach(() => {
  session.token = "token";
  api.mockReset();
  api.mockImplementation(async (url) => (url.endsWith("/api/v1/me") ? me() : Response.json({ done: true })));
  vi.stubGlobal("fetch", api);
});

const sent = () => api.mock.calls.map(([url]) => url).filter((url) => !url.endsWith("/api/v1/me"));

describe("actionFetch", () => {
  it("sends the request for someone with the right", async () => {
    signedInAs("TRIVIUM_FINANCE");
    const response = await actionFetch("payroll.manage", "/api/v1/finance/pay-periods/1/lock", { method: "POST" });
    expect(response.status).toBe(200);
    expect(sent()).toEqual(["http://api.test/api/v1/finance/pay-periods/1/lock"]);
  });

  it.each(["COACH", "CLUB_BILLING", "TRIVIUM_OPS", "ADMIN", "PLATFORM_ADMIN"])("sends nothing for %s", async (role) => {
    signedInAs(role);
    const response = await actionFetch("payroll.manage", "/api/v1/finance/pay-periods/1/lock", { method: "POST" });
    expect(response.status).toBe(403);
    expect(((await response.json()) as { detail: string }).detail).toBe("Your account cannot do this.");
    expect(sent()).toEqual([]);
  });

  it("passes on a sign-out or an outage without sending anything", async () => {
    me = () => new Response(null, { status: 401 });
    expect((await actionFetch("hours.log", "/x")).status).toBe(401);
    me = () => new Response(null, { status: 503 });
    expect((await actionFetch("hours.log", "/x")).status).toBe(503);
    session.token = undefined;
    expect((await actionFetch("hours.log", "/x")).status).toBe(401);
    expect(sent()).toEqual([]);
  });
});

describe("page guards", () => {
  it("does not mistake an outage for being signed out", async () => {
    me = () => new Response(null, { status: 503 });
    await expect(requirePage("/dashboard/coach")).rejects.toThrow("could not be loaded");
    me = () => new Response(null, { status: 401 });
    await expect(getMe()).resolves.toBeNull();
    await expect(requirePage("/dashboard/coach")).rejects.toThrow("redirect /login");
  });

  it("sends people away from pages that are not theirs", async () => {
    signedInAs("COACH");
    await expect(requirePage("/dashboard/finance/payouts")).rejects.toThrow("redirect /dashboard/coach");
    await expect(requireArea("ops")).rejects.toThrow("redirect /dashboard/coach");
    signedInAs("ADMIN");
    await expect(requirePage("/dashboard/ops/placements/[id]")).rejects.toThrow("redirect /dashboard/ops");
  });

  it("holds accounts back until two-step sign-in is set up", async () => {
    signedInAs("TRIVIUM_FINANCE", { mfaPending: true });
    await expect(requirePage("/dashboard/finance")).rejects.toThrow("redirect /dashboard/security");
    await expect(requireArea("finance")).rejects.toThrow("redirect /dashboard/security");
  });
});
