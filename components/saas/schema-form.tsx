"use client";

import { QuestionFields } from "@/components/forms/question-fields";
import type { JsonSchema } from "@/lib/api/types";
import { questionsOf } from "@/lib/forms/questions";
import { outlineButton } from "@/lib/ui-classes";

/** The questions as the public page shows them. */
export function SchemaForm({ schema }: { schema: JsonSchema }) {
  return (
    <form className="mt-4 space-y-5 rounded-2xl border border-line bg-white p-4" onSubmit={(event) => event.preventDefault()}>
      {schema.title ? <h3 className="font-semibold text-ink">{schema.title}</h3> : null}
      <QuestionFields questions={questionsOf(schema)} idPrefix="preview" />
      <button type="submit" className={outlineButton}>
        Preview only
      </button>
    </form>
  );
}
