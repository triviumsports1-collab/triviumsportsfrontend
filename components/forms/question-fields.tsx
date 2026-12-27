import { optionLabel, type Question } from "@/lib/forms/questions";
import { fieldClassName, labelClassName } from "@/lib/ui-classes";

/** Room for the label when the page jumps to a question, as the header of the site stays on top. */
const answerClass = `${fieldClassName} scroll-mt-32`;

function Control({ question, id, describedBy, invalid }: { question: Question; id: string; describedBy?: string; invalid: boolean }) {
  const { name, kind, options, initial, required, maxLength, autoComplete } = question;
  const shared = { id, name, required, "aria-describedby": describedBy, "aria-invalid": invalid || undefined };
  if (kind === "choice") {
    return (
      <select {...shared} className={answerClass} defaultValue={initial && options.includes(initial) ? initial : ""}>
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabel(option)}
          </option>
        ))}
      </select>
    );
  }
  if (kind === "paragraph") {
    return <textarea {...shared} rows={5} maxLength={maxLength} defaultValue={initial} className={`${answerClass} py-3`} />;
  }
  return (
    <input
      {...shared}
      type={kind}
      min={question.min}
      step={kind === "number" && !question.whole ? "any" : undefined}
      maxLength={maxLength}
      autoComplete={autoComplete}
      defaultValue={initial}
      className={answerClass}
    />
  );
}

/** The questions of a published form. The public pages and the preview on the Forms page both use this. */
export function QuestionFields({
  questions,
  errors = {},
  idPrefix = "question",
}: {
  questions: Question[];
  errors?: Record<string, string>;
  idPrefix?: string;
}) {
  return questions.map((question) => {
    const { name, label, hint, required, kind } = question;
    const id = `${idPrefix}-${name}`;
    const error = errors[name];
    const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
    const star = required ? (
      <span aria-hidden="true" className="text-brand-deep">
        {" "}
        *
      </span>
    ) : null;
    return (
      <div key={name}>
        {kind === "checkbox" ? (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink" htmlFor={id}>
            <input
              id={id}
              name={name}
              type="checkbox"
              value="true"
              required={required}
              defaultChecked={question.initial === "true"}
              aria-describedby={describedBy}
              aria-invalid={error ? true : undefined}
              className="size-5 shrink-0 scroll-mt-32 accent-brand"
            />
            <span>
              {label}
              {star}
            </span>
          </label>
        ) : (
          <>
            <label className={labelClassName} htmlFor={id}>
              {label}
              {star}
            </label>
            <Control question={question} id={id} describedBy={describedBy} invalid={Boolean(error)} />
          </>
        )}
        {hint ? (
          <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-ink-muted">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>
    );
  });
}
