"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmAction, outcomeOf } from "@/components/saas/decide";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { SchemaForm } from "@/components/saas/schema-form";
import { useToast } from "@/components/saas/toast";
import type { FormDefinition, JsonSchema } from "@/lib/api/types";
import { inOrder, isPublicForm, publicFormProblem, withOrder } from "@/lib/forms/questions";
import { publishFormAction, saveFormDefinitionAction, type ActionResult } from "@/lib/saas/actions";
import { FORM_ADDRESS, isInternalForm, readDefinition } from "@/lib/saas/form-definition";
import { useUnsavedChanges } from "@/lib/saas/unsaved";
import { primaryButton } from "@/lib/ui-classes";

const STARTER: JsonSchema = {
  type: "object",
  title: "Club intake",
  properties: {
    clubName: { type: "string", title: "Club name" },
    city: { type: "string", title: "City" },
    courts: { type: "number", title: "Number of courts" },
  },
  required: ["clubName"],
};

const print = (schema: JsonSchema) => JSON.stringify(schema, null, 2);

/** One version of a form with a live preview. Only drafts can change; anything else is saved as a new draft. */
export function FormEditor({ form, liveVersion }: { form: FormDefinition | null; liveVersion: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const first = print(form ? inOrder(form.schemaJson, form.slug) : STARTER);
  const [slug, setSlug] = useState(form?.slug ?? "");
  const [text, setText] = useState(first);
  /** What the API has, so a saved draft can be published without a reload. */
  const [saved, setSaved] = useState(first);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);
  const { schema, problem: mistake } = readDefinition(text);
  const draft = form?.status === "DRAFT";
  const dirty = text !== saved || (!form && slug !== "");
  useUnsavedChanges(dirty);

  async function save(target: HTMLFormElement) {
    const address = slug.trim();
    const fields: Record<string, string> = {};
    if (!FORM_ADDRESS.test(address)) fields.slug = "Use lowercase letters and numbers, with a hyphen between words.";
    if (!schema) fields.schemaJson = mistake;
    const blocked = schema && isPublicForm(address) ? publicFormProblem(address, schema) : null;
    if (blocked) fields.schemaJson = blocked;
    if (!schema || Object.keys(fields).length > 0) {
      setProblem({ detail: null, fields });
      focusFirstError(target);
      return;
    }
    setPending(true);
    setProblem(NO_PROBLEM);
    const result = await saveFormDefinitionAction({
      id: draft ? form.id : undefined,
      slug: address,
      schemaJson: withOrder(schema),
    }).catch((): ActionResult => ({ ok: false }));
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, ["slug", "schemaJson"], "The draft was not saved. Try again."));
      focusFirstError(target);
      return;
    }
    setSaved(text);
    toast(draft ? "Draft saved." : "Saved as a new draft.");
    if (!draft && result.id) router.replace(`/dashboard/admin/forms?form=${result.id}`);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save(event.currentTarget);
        }}
      >
        <ProblemAlert detail={problem.detail} />
        <Field
          label="Form address"
          hint={form ? "It cannot change after the first save." : "For example club-intake. It cannot change after the first save."}
          error={problem.fields.slug}
        >
          {(control) => (
            <input
              {...control}
              value={slug}
              disabled={form !== null}
              maxLength={128}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setSlug(event.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field
          label="Form definition"
          hint="Written as JSON Schema: one entry under “properties” for each question, in the order they are asked."
          error={problem.fields.schemaJson}
        >
          {(control) => (
            <textarea
              {...control}
              value={text}
              rows={18}
              spellCheck={false}
              autoCapitalize="none"
              onChange={(event) => setText(event.target.value)}
              className={`${areaClass} font-mono text-sm`}
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : form && !draft ? "Save as new draft" : "Save draft"}
          </button>
          {draft && !dirty ? (
            <ConfirmAction
              quiet
              label="Publish"
              about={`${form.slug}, version ${form.version}`}
              title="Publish this version?"
              done={`Version ${form.version} is published.`}
              run={async () => outcomeOf(await publishFormAction(form.id))}
            >
              <p>
                {isInternalForm(form.slug)
                  ? `The dashboard uses version ${form.version} from now on.`
                  : isPublicForm(form.slug)
                    ? `The public page asks the questions of version ${form.version} from now on.`
                    : `Answers to this form are checked against version ${form.version} from now on. No page of the site shows this form.`}
                {liveVersion ? ` It replaces version ${liveVersion}, which stays in the list as retired.` : ""}
              </p>
              <p>A published version cannot be changed. To change the form later, save a new draft.</p>
            </ConfirmAction>
          ) : null}
          {draft && dirty ? <p className="text-sm text-ink-muted">Save your changes before you publish.</p> : null}
        </div>
      </form>
      <section aria-labelledby="preview">
        <h2 id="preview" className="text-lg font-semibold text-ink">
          Preview
        </h2>
        {schema && Object.keys(schema.properties ?? {}).length === 0 ? (
          <p className="mt-4 rounded-2xl border border-line bg-white p-4 text-sm text-ink-muted">There are no questions to show.</p>
        ) : schema ? (
          <SchemaForm schema={schema} />
        ) : (
          <p role="status" className="mt-4 break-words rounded-2xl border border-line bg-white p-4 text-sm text-red-800">
            {mistake}
          </p>
        )}
      </section>
    </div>
  );
}
