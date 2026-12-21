import { afterEach, describe, expect, it, vi } from "vitest";
import { PROXY_HEADER, visitorAddress, visitorHeaders } from "@/lib/api/visitor";

const headers = (values: Record<string, string>) => new Headers(values);

describe("visitor address for the API", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("takes the first address Vercel reported", () => {
    expect(visitorAddress(headers({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe("203.0.113.7");
    expect(visitorAddress(headers({ "x-real-ip": "203.0.113.8" }))).toBe("203.0.113.8");
    expect(visitorAddress(headers({}))).toBe("");
  });

  it("adds the proxy key only when it is set", () => {
    vi.stubEnv("PROXY_SHARED_SECRET", "");
    expect(visitorHeaders("203.0.113.7")).toEqual({ "X-Forwarded-For": "203.0.113.7", "X-Real-IP": "203.0.113.7" });
    vi.stubEnv("PROXY_SHARED_SECRET", " key-of-at-least-thirty-two-characters ");
    expect(visitorHeaders("203.0.113.7")[PROXY_HEADER]).toBe("key-of-at-least-thirty-two-characters");
    expect(visitorHeaders("")).toEqual({ [PROXY_HEADER]: "key-of-at-least-thirty-two-characters" });
  });
});
