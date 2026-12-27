import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT } from "@/app/api/jobs/resume/route";
import { POST as submitForm } from "@/app/api/v1/forms/[slug]/submissions/route";
import { POST as apply } from "@/app/api/v1/jobs/[slug]/apply/route";
import { resumeAddress, SITE_UPLOAD_BYTES } from "@/lib/jobs/resume";

vi.mock("server-only", () => ({}));

const ID = "bf5f3b25-0ceb-4dd4-9495-950623843810";
const SITE = "https://www.site.example";
const upstream = vi.fn<typeof fetch>();
const params = { params: Promise.resolve({ slug: "head-coach" }) };

function post(body: string) {
  return new NextRequest(`${SITE}/api/v1/jobs/head-coach/apply`, {
    method: "POST",
    headers: { Origin: SITE, Cookie: "ts_access=token-1; ts_refresh=secret", "X-Forwarded-For": "203.0.113.7" },
    body,
  });
}

const sent = () => {
  const [url, init] = upstream.mock.calls[0];
  return { url: String(url), headers: new Headers(init?.headers) };
};

beforeEach(() => {
  vi.stubGlobal("fetch", upstream);
  vi.stubEnv("API_BASE_URL", "http://api.test");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  upstream.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("job applications", () => {
  it("sends the application for the signed-in person, without the Origin or the other cookies", async () => {
    upstream.mockResolvedValue(Response.json({ id: ID }, { status: 201, headers: { Location: "/api/v1/jobs/head-coach/apply" } }));
    const answer = await apply(post('{"email":"a@b.test"}'), params);
    expect(answer.status).toBe(201);
    expect(answer.headers.get("Location")).toBe("/api/v1/jobs/head-coach/apply");
    expect(sent().url).toBe("http://api.test/api/v1/jobs/head-coach/apply");
    expect(sent().headers.get("Authorization")).toBe("Bearer token-1");
    expect(sent().headers.get("Origin")).toBeNull();
    expect(sent().headers.get("Cookie")).toBeNull();
    expect(sent().headers.get("X-Forwarded-For")).toBe("203.0.113.7");
  });

  it("never sends the session with a public form", async () => {
    upstream.mockResolvedValue(Response.json({}, { status: 201 }));
    await submitForm(post("{}"), params);
    expect(sent().headers.get("Authorization")).toBeNull();
  });

  it("keeps the API's refusal, and answers plainly when it cannot be reached or the body is not JSON", async () => {
    upstream.mockResolvedValueOnce(Response.json({ detail: "You have already applied to this job" }, { status: 409 }));
    expect((await apply(post("{}"), params)).status).toBe(409);
    upstream.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.1"));
    const down = await apply(post("{}"), params);
    expect(down.status).toBe(503);
    expect(JSON.stringify(await down.json())).not.toContain("ECONNREFUSED");
    expect((await apply(post("not json"), params)).status).toBe(400);
  });
});

describe("resumes", () => {
  const ticket = { objectId: ID, uploadUrl: `https://api.example/api/v1/vault/objects/${ID}?op=PUT&expires=9&ct=application%2Fpdf&sig=a%2Bb%3D` };
  const put = (address: string, body: BodyInit) =>
    PUT(new NextRequest(`${SITE}${address}`, { method: "PUT", headers: { "Content-Type": "application/pdf", Origin: SITE }, body }));

  it("goes through the site with its signature intact", async () => {
    upstream.mockResolvedValue(new Response(null, { status: 204 }));
    expect((await put(resumeAddress(ticket, 1000), "%PDF")).status).toBe(204);
    expect(sent().url).toBe(`http://api.test/api/v1/vault/objects/${ID}?op=PUT&expires=9&ct=application%2Fpdf&sig=a%2Bb%3D`);
    expect(sent().headers.get("Origin")).toBeNull();
  });

  it("goes straight to the API when the host would refuse its size", async () => {
    expect(resumeAddress(ticket, SITE_UPLOAD_BYTES)).toMatch(/^\/api\/jobs\/resume\?/);
    expect(resumeAddress(ticket, SITE_UPLOAD_BYTES + 1)).toBe(ticket.uploadUrl);
    expect((await put(`/api/jobs/resume?id=${ID}`, new Uint8Array(SITE_UPLOAD_BYTES + 1))).status).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("only reaches files in the vault", async () => {
    expect((await put("/api/jobs/resume?id=../../me", "x")).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });
});
