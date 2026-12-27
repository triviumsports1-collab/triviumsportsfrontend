import { describe, expect, it } from "vitest";
import type { PipelineSearch } from "@/lib/api/types";
import { hiringApiPath, hiringHref, readHiringQuery, withMoved } from "@/lib/saas/hiring";

const JOB = "018a45ff-6eea-4f6a-8a49-275391a67bb9";

describe("the hiring address", () => {
  it("leaves out what the API would refuse", () => {
    const query = readHiringQuery({ stage: "NONSENSE", show: "x", jobId: "1 or 1", page: "-4", q: ` ${"a".repeat(120)}`, view: "x" });
    expect(query).toEqual({ view: "board", q: "a".repeat(100), stage: "", show: "all", jobId: "", organizationId: "", page: 1 });
    expect(hiringHref("/p", readHiringQuery({}))).toBe("/p");
  });

  it("survives a round trip", () => {
    const query = readHiringQuery({ view: "list", q: "Casey", stage: "OFFER", jobId: JOB, page: "3" });
    const address = hiringHref("/p", query, "abc");
    expect(address).toBe(`/p?view=list&applicationId=abc&q=Casey&stage=OFFER&jobId=${JOB}&page=3`);
    expect(readHiringQuery(Object.fromEntries(new URLSearchParams(address.split("?")[1])))).toEqual(query);
  });

  it("shows withdrawn applicants in the list, which the board has no column for", () => {
    expect(readHiringQuery({ stage: "WITHDRAWN", view: "board" }).view).toBe("list");
  });
});

describe("the question to the API", () => {
  it("asks for the board, or for one page of the list counted from 0", () => {
    expect(hiringApiPath(readHiringQuery({}))).toBe("/api/v1/applications/board?perStage=20");
    expect(hiringApiPath(readHiringQuery({ view: "list", page: "2", show: "review" }))).toBe(
      "/api/v1/applications/search?stage=APPLIED&stage=PHONE_SCREEN&page=1&size=25",
    );
  });
});

describe("moving somebody", () => {
  const result = {
    content: [{ id: "a", status: "APPLIED" }],
    page: 0,
    size: 20,
    totalElements: 61,
    stageCounts: { APPLIED: 61, OFFER: 0 },
    jobs: [],
  } as unknown as PipelineSearch;

  it("moves the count with the person, and back", () => {
    const moved = withMoved(result, "a", "OFFER");
    expect(moved.content[0].status).toBe("OFFER");
    expect(moved.stageCounts).toEqual({ APPLIED: 60, OFFER: 1 });
    expect(withMoved(moved, "a", "APPLIED")).toEqual(result);
  });

  it("changes nothing for somebody who is not on screen", () => {
    expect(withMoved(result, "b", "OFFER")).toBe(result);
  });
});
