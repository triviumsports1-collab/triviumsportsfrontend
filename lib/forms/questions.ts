import type { JsonSchema } from "@/lib/api/types";

/** The four forms of the public site, and how the published definition of one becomes questions on a page. */
export const PUBLIC_FORMS = ["coach-intake", "club-intake", "player-intake", "contact"] as const;
export type PublicForm = (typeof PUBLIC_FORMS)[number];

export type Question = {
  name: string;
  label: string;
  hint?: string;
  kind: "text" | "email" | "tel" | "date" | "number" | "choice" | "paragraph" | "checkbox";
  required: boolean;
  options: string[];
  /** Chosen before the visitor does anything. */
  initial?: string;
  whole?: boolean;
  min?: number;
  maxLength?: number;
  autoComplete?: string;
};

/**
 * The database does not keep the order of the questions, only that of lists. So a saved definition also lists the
 * names in order here; the editor writes and hides it.
 */
const ORDER = "x-order";

const text = (title: string, description?: string): JsonSchema => ({ type: "string", title, ...(description ? { description } : {}) });
const paragraph = (title: string, description?: string): JsonSchema => ({ ...text(title, description), maxLength: 4000 });
const choice = (title: string, options: string[]): JsonSchema => ({ ...text(title), enum: options });
const email: JsonSchema = { ...text("E-mail"), format: "email" };
const tennis: JsonSchema = { ...choice("Sport", ["Tennis"]), default: "Tennis" };

/**
 * The same questions as FormIntakeCatalog.java. Shown while the API cannot be reached, and the order of definitions
 * that were saved without one.
 */
const BUILT_IN: Record<PublicForm, JsonSchema> = {
  "coach-intake": {
    type: "object",
    title: "Coach intake",
    required: ["fullName", "countryFrom", "citizenshipCountry", "sport", "email", "phone", "professionalExperience", "callAvailability"],
    properties: {
      fullName: text("Full name"),
      countryFrom: text("Country you are from"),
      citizenshipCountry: text("Country of citizenship"),
      sport: tennis,
      email,
      phone: text("Phone number (WhatsApp)", "Include country code."),
      professionalExperience: paragraph("Professional experiences", "Clubs, academies, college tennis, certifications."),
      yearsCoaching: text("Years coaching", "Optional."),
      relocate: choice("Willing to relocate within the U.S.", ["Yes", "No", "Open to discussion"]),
      callAvailability: text("Preferred virtual call availability", "Days and times that work in your time zone."),
      notes: paragraph("Anything else you would like us to know?"),
    },
  },
  "club-intake": {
    type: "object",
    title: "Club intake",
    required: ["clubName", "contactName", "email", "phone", "location", "sports", "openPositions", "weeklyHours"],
    properties: {
      clubName: text("Club name", "Academy or tennis club."),
      contactName: text("Contact person name"),
      email,
      phone: text("Contact number", "Include country code."),
      location: text("Location", "City and state, or country if outside the U.S."),
      sports: tennis,
      openPositions: { type: "integer", title: "Number of open coaching positions to fill", minimum: 1 },
      weeklyHours: text("Estimated weekly hours offered to a new coach"),
      timing: text("When do you need coaches on court?", "Optional."),
      notes: paragraph("Anything else you would like to mention?"),
    },
  },
  "player-intake": {
    type: "object",
    title: "Player intake",
    required: [
      "fullName", "college", "major", "graduationDate", "sport", "nationality",
      "athleticBackground", "email", "phone", "callAvailability", "ageConfirm",
    ],
    properties: {
      fullName: text("Full name"),
      college: text("College you currently attend in the U.S."),
      major: text("Degree / major"),
      graduationDate: { ...text("Expected graduation date"), format: "date" },
      sport: tennis,
      nationality: text("Nationality"),
      athleticBackground: paragraph("Professional experience / athletic background"),
      email,
      phone: text("Phone number (U.S. or WhatsApp)"),
      callAvailability: text("Preferred availability for our virtual call", "Days and times."),
      ageConfirm: choice("I confirm I am 18 or older", ["Yes"]),
      notes: paragraph("Anything else you would like us to know?"),
    },
  },
  contact: {
    type: "object",
    title: "Contact",
    required: ["email", "message"],
    properties: {
      name: text("Name"),
      email,
      audience: choice("I am a", ["coach", "player", "club", "other"]),
      message: paragraph("Message", "Tell us about courts, calendars, or who should be on them."),
    },
  },
};

export function isPublicForm(slug: string): slug is PublicForm {
  return (PUBLIC_FORMS as readonly string[]).includes(slug);
}

export function builtInForm(slug: PublicForm): JsonSchema {
  return BUILT_IN[slug];
}

/** The definition with its questions in the order they are asked, and without the list that remembers it. */
export function inOrder(schema: JsonSchema, slug?: string): JsonSchema {
  const { [ORDER]: saved, ...rest } = schema;
  if (!rest.properties) return rest;
  const properties = rest.properties;
  const known = Array.isArray(saved) ? saved : slug && isPublicForm(slug) ? Object.keys(BUILT_IN[slug].properties ?? {}) : [];
  const names = [...new Set([...known.filter((name) => Object.hasOwn(properties, name)), ...Object.keys(properties)])];
  return { ...rest, properties: Object.fromEntries(names.map((name) => [name, properties[name]])) };
}

/** What to save, so that the order survives. */
export function withOrder(schema: JsonSchema): JsonSchema {
  return schema.properties ? { ...schema, [ORDER]: Object.keys(schema.properties) } : schema;
}

/** FormSpamGuard refuses a longer answer: long ones are only for these questions. */
const LONG = ["message", "notes", "professionalExperience", "athleticBackground"];
const SHORT_ANSWER = 500;
const LONG_ANSWER = 4000;

const AUTO_COMPLETE: Record<string, string> = { name: "name", fullName: "name", contactName: "name", email: "email", phone: "tel" };

function kindOf(name: string, field: JsonSchema): Question["kind"] {
  if (field.enum && field.enum.length > 0) return "choice";
  if (field.type === "boolean") return "checkbox";
  if (field.type === "number" || field.type === "integer") return "number";
  if (field.format === "date") return "date";
  if (field.format === "email" || name === "email") return "email";
  if (name === "phone") return "tel";
  return (field.maxLength ?? 0) > SHORT_ANSWER ? "paragraph" : "text";
}

export function questionsOf(schema: JsonSchema, slug?: string): Question[] {
  const required = new Set(schema.required ?? []);
  return Object.entries(inOrder(schema, slug).properties ?? {}).map(([name, field]) => {
    const kind = kindOf(name, field);
    const most = LONG.includes(name) ? LONG_ANSWER : SHORT_ANSWER;
    return {
      name,
      label: field.title ?? name,
      hint: field.description,
      kind,
      required: required.has(name),
      options: (field.enum ?? []).map(String),
      initial: field.default === undefined ? undefined : String(field.default),
      whole: field.type === "integer",
      min: field.minimum,
      maxLength: kind === "text" || kind === "paragraph" ? Math.min(field.maxLength ?? most, most) : undefined,
      autoComplete: AUTO_COMPLETE[name],
    };
  });
}

/** "coach" is shown as "Coach"; the answer that is sent stays "coach". */
export function optionLabel(option: string): string {
  return option.charAt(0).toUpperCase() + option.slice(1);
}

/** What was typed, ready to send, or what to correct in each question. */
export function readAnswers(questions: Question[], data: FormData) {
  const payload: Record<string, string | number | boolean> = {};
  const errors: Record<string, string> = {};
  for (const question of questions) {
    const { name, kind, required } = question;
    const value = String(data.get(name) ?? "").trim();
    if (!value) {
      if (required) {
        errors[name] = kind === "checkbox" ? "Tick this box to continue." : kind === "choice" ? "Choose an answer." : "This question needs an answer.";
      }
      continue;
    }
    if (kind === "checkbox") {
      payload[name] = true;
    } else if (kind === "number") {
      const number = Number(value);
      if (!Number.isFinite(number) || (question.whole && !Number.isInteger(number))) {
        errors[name] = question.whole ? "Enter a whole number." : "Enter a number.";
      } else if (question.min !== undefined && number < question.min) {
        errors[name] = `Enter ${question.min} or more.`;
      } else {
        payload[name] = number;
      }
    } else if (kind === "email" && !/^\S+@\S+\.\S+$/.test(value)) {
      errors[name] = "Enter a valid email address, for example name@example.com.";
    } else {
      payload[name] = value;
    }
  }
  return { payload, errors };
}

/** Bots fill these in, so the API silently drops any answer that has one (FormHoneypot). */
const TRAPS = ["website", "company", "url", "homepage", "fax"];
const MOST_QUESTIONS = 40;

/** Why nobody could send this form if it were published, or null. The API asks for these whatever the form says. */
export function publicFormProblem(slug: PublicForm, schema: JsonSchema): string | null {
  const properties = schema.properties ?? {};
  const names = Object.keys(properties);
  const required = schema.required ?? [];
  const needed = slug === "club-intake" ? ["email", "openPositions"] : slug === "player-intake" ? ["email", "ageConfirm"] : ["email"];
  const missing = needed.find((name) => !names.includes(name) || !required.includes(name));
  if (missing) {
    return `This form needs the question “${missing}”, also listed under “required”. Without it nobody could send the form.`;
  }
  if (slug === "player-intake" && !properties.ageConfirm.enum?.includes("Yes")) {
    return "The question “ageConfirm” needs “Yes” as an answer. Without it nobody could send the form.";
  }
  const trap = names.find((name) => TRAPS.includes(name) || name.startsWith("cf-"));
  if (trap) {
    return `Choose another name for the question “${trap}”. The spam protection uses that name and would drop the answers.`;
  }
  return names.length > MOST_QUESTIONS ? `Ask at most ${MOST_QUESTIONS} questions. Longer forms are treated as spam.` : null;
}
