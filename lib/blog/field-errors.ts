import { TRY_AGAIN, type Failure } from "@/lib/blog/result";

/** Errors by the last part of the field's name ("page.seoTitle" is "seoTitle"), as the forms use them. */
export function shortErrors(failure: Failure | null): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!failure) {
    return errors;
  }
  for (const [field, message] of Object.entries(failure.fieldErrors ?? {})) {
    errors[field.split(".").at(-1) ?? field] = message;
  }
  if (failure.field && failure.detail) {
    const extra = failure.suggestion ? `. Free: ${failure.suggestion}` : "";
    errors[failure.field.split(".").at(-1) ?? failure.field] = `${failure.detail}${extra}`;
  }
  return errors;
}

/** One line for the top of a form. */
export function headline(failure: Failure | null): string | null {
  if (!failure) {
    return null;
  }
  const hits = failure.check?.denylistHits ?? [];
  if (hits.length > 0) {
    return `${failure.detail ?? "This text cannot be public"}: ${[...new Set(hits.map((hit) => `"${hit.phrase}"`))].join(", ")}`;
  }
  return failure.detail ?? (Object.keys(failure.fieldErrors ?? {}).length > 0 ? "Check the marked fields." : TRY_AGAIN);
}
