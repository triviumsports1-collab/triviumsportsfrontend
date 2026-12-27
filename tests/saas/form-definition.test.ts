import { describe, expect, it } from "vitest";
import { FORM_ADDRESS, readDefinition } from "@/lib/saas/form-definition";

describe("form definitions", () => {
  it("reads a definition", () => {
    const read = readDefinition('{"title":"Club","properties":{"city":{"type":"string"}},"required":["city"]}');
    expect(read.problem).toBeNull();
    expect(read.schema?.title).toBe("Club");
    expect(readDefinition('{"options":[]}').problem).toBeNull();
  });

  it.each([
    ["{", /not valid JSON/],
    ["null", /has to be an object/],
    ["[]", /has to be an object/],
    ["{}", /has to be an object/],
    ['{"properties":[]}', /“properties”/],
    ['{"properties":{"city":null}}', /“city”/],
    ['{"properties":{"city":{"enum":"a"}}}', /“city”/],
    ['{"properties":{},"required":"city"}', /“required”/],
    ['{"properties":{"city":{}},"required":["town"]}', /“town”.*no such question/],
  ])("explains %s", (text, message) => {
    expect(readDefinition(text)).toEqual({ schema: null, problem: expect.stringMatching(message) });
  });

  it("knows a form address", () => {
    for (const good of ["contact", "club-intake-2"]) expect(FORM_ADDRESS.test(good)).toBe(true);
    for (const bad of ["", "Club", "club intake", "-club", "club--intake"]) expect(FORM_ADDRESS.test(bad)).toBe(false);
  });
});
