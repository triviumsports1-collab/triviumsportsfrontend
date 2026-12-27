import type { FormDefinition, JsonSchema } from "@/lib/api/types";
import type { Badge } from "@/lib/saas/status";

const STATUS: Record<FormDefinition["status"], Badge> = {
  DRAFT: { label: "Draft", tone: "waiting" },
  PUBLISHED: { label: "Published", tone: "good" },
  RETIRED: { label: "Retired", tone: "quiet" },
};

export function formBadge(status: FormDefinition["status"]): Badge {
  return STATUS[status];
}

/** Settings of the dashboard itself, kept as forms. The API never shows these to the public. */
export function isInternalForm(slug: string): boolean {
  return slug.startsWith("internal-");
}

/** The public pages ask fixed questions for these (intake-form, contact-form); the API accepts what the published version lists. */
const BUILT_IN = ["coach-intake", "club-intake", "player-intake", "contact"];

export function isBuiltInForm(slug: string): boolean {
  return BUILT_IN.includes(slug);
}

export const FORM_ADDRESS = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads what was typed as a form definition, or says what is wrong with it. */
export function readDefinition(text: string): { schema: JsonSchema; problem: null } | { schema: null; problem: string } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { schema: null, problem: `This is not valid JSON. ${error instanceof Error ? error.message : ""}`.trim() };
  }
  if (!isObject(value) || Object.keys(value).length === 0) {
    return { schema: null, problem: "The definition has to be an object, written between { and }." };
  }
  const { properties, required } = value;
  if (properties !== undefined && !isObject(properties)) {
    return { schema: null, problem: "“properties” has to be an object with one entry for each question." };
  }
  const broken = Object.entries(properties ?? {}).find(
    ([, field]) => !isObject(field) || (field.enum !== undefined && !Array.isArray(field.enum)),
  );
  if (broken) {
    return { schema: null, problem: `The question “${broken[0]}” is not written correctly.` };
  }
  if (required !== undefined && !Array.isArray(required)) {
    return { schema: null, problem: "“required” has to be a list of question names." };
  }
  return { schema: value as JsonSchema, problem: null };
}
