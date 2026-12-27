import { describe, expect, it } from "vitest";
import type { JsonSchema } from "@/lib/api/types";
import { builtInForm, inOrder, PUBLIC_FORMS, publicFormProblem, questionsOf, readAnswers, withOrder } from "@/lib/forms/questions";

/** As the database gives a definition back: names by length, then by letter. */
function stored(schema: JsonSchema): JsonSchema {
  const names = Object.keys(schema.properties ?? {}).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  return { ...schema, properties: Object.fromEntries(names.map((name) => [name, schema.properties![name]])) };
}

function answers(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

describe("questions of the public forms", () => {
  it.each(PUBLIC_FORMS)("%s can be sent as built in, and keeps its order in the database", (slug) => {
    const schema = builtInForm(slug);
    const names = Object.keys(schema.properties ?? {});
    expect(publicFormProblem(slug, schema)).toBeNull();
    // Saved before the order was kept.
    expect(questionsOf(stored(schema), slug).map((question) => question.name)).toEqual(names);
    const moved = { ...schema, properties: Object.fromEntries(Object.entries(schema.properties ?? {}).reverse()) };
    expect(Object.keys(inOrder(stored(withOrder(moved)), slug).properties ?? {})).toEqual([...names].reverse());
    expect(inOrder(withOrder(moved), slug)).not.toHaveProperty("x-order");
  });

  it("puts a question the saved order does not know last, and skips one that is gone", () => {
    const schema = { "x-order": ["b", "gone", "a"], properties: { a: {}, b: {}, c: {} } };
    expect(questionsOf(schema).map((question) => question.name)).toEqual(["b", "a", "c"]);
  });

  it("chooses the kind of answer", () => {
    const kinds = Object.fromEntries(questionsOf(builtInForm("player-intake"), "player-intake").map((q) => [q.name, q.kind]));
    expect(kinds).toMatchObject({ email: "email", phone: "tel", graduationDate: "date", ageConfirm: "choice", notes: "paragraph", major: "text" });
    const [long, agree] = questionsOf({ properties: { story: { maxLength: 4000 }, agree: { type: "boolean" } } });
    // The API refuses more than 500 characters for a question it does not know.
    expect(long).toMatchObject({ kind: "paragraph", maxLength: 500, label: "story" });
    expect(agree.kind).toBe("checkbox");
  });

  it("reads answers, and explains what is wrong", () => {
    const questions = questionsOf({
      required: ["email", "courts", "agree", "level"],
      properties: { email: {}, courts: { type: "integer", minimum: 1 }, agree: { type: "boolean" }, level: { enum: ["a"] }, extra: {} },
    });
    expect(readAnswers(questions, answers({ email: " a@b.co ", courts: "2", agree: "true", level: "a", website: "x" }))).toEqual({
      payload: { email: "a@b.co", courts: 2, agree: true, level: "a" },
      errors: {},
    });
    expect(Object.keys(readAnswers(questions, answers({})).errors)).toEqual(["email", "courts", "agree", "level"]);
    expect(readAnswers(questions, answers({ email: "a@b", courts: "1.5" })).errors).toMatchObject({
      email: expect.stringMatching(/valid email/),
      courts: "Enter a whole number.",
    });
    expect(readAnswers(questions, answers({ courts: "0" })).errors.courts).toBe("Enter 1 or more.");
  });

  it.each([
    ["contact", { properties: { message: {} } }, /“email”/],
    ["contact", { properties: { email: {} } }, /“email”.*“required”/],
    ["club-intake", { required: ["email"], properties: { email: {} } }, /“openPositions”/],
    ["player-intake", { required: ["email", "ageConfirm"], properties: { email: {}, ageConfirm: { enum: ["I am"] } } }, /“Yes”/],
    ["contact", { required: ["email"], properties: { email: {}, company: {} } }, /“company”.*spam/],
  ] as const)("does not let %s be saved in a way nobody could send", (slug, schema, message) => {
    expect(publicFormProblem(slug, schema as unknown as JsonSchema)).toMatch(message);
  });
});
