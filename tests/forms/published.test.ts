import { afterEach, describe, expect, it, vi } from "vitest";
import { publishedQuestions } from "@/lib/forms/published";

vi.mock("server-only", () => ({}));

const names = async () => (await publishedQuestions("contact")).map((question) => question.name);
const builtIn = ["name", "email", "audience", "message"];

describe("published questions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows what is published", async () => {
    const answer = { schemaJson: { "x-order": ["topic", "email"], properties: { email: {}, topic: {} } } };
    const fetched = vi.fn(async () => Response.json(answer));
    vi.stubGlobal("fetch", fetched);
    expect(await names()).toEqual(["topic", "email"]);
    expect(fetched).toHaveBeenCalledWith(expect.stringMatching(/\/api\/v1\/forms\/contact$/), expect.objectContaining({ next: { revalidate: 300, tags: ["form:contact"] } }));
  });

  it.each([
    ["the API is down", async () => Promise.reject(new Error("refused"))],
    ["the API answers with an error", async () => new Response("no", { status: 500 })],
    ["the answer is not a form", async () => Response.json({})],
    ["the form has no questions", async () => Response.json({ schemaJson: { type: "object" } })],
  ])("shows the built-in questions when %s", async (_, fetcher) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(fetcher));
    expect(await names()).toEqual(builtIn);
  });
});
