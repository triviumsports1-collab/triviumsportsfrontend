"use client";

import { cardClass, outlineButton } from "@/components/blog/ui";
import type { CheckResult, Issue } from "@/lib/blog/types";

/** What stops the post from going public, and what would make it better. The API decides. */
export function Checklist({
  check,
  extraWarnings,
  contentProblem,
  wordCount,
  open,
  onToggle,
  onOpen,
}: {
  check: CheckResult;
  extraWarnings: Issue[];
  /** The API could not read the text, for example because of a broken link. */
  contentProblem: string | null;
  wordCount: number;
  /** On small screens the list is folded away so the text comes first. */
  open: boolean;
  onToggle: () => void;
  onOpen: (field: string) => void;
}) {
  const warnings = [...check.warnings, ...extraWarnings];
  const blocked = check.missing.length + check.denylistHits.length + (contentProblem ? 1 : 0);
  return (
    <section id="post-checklist" tabIndex={-1} aria-labelledby="checklist-title" className={`p-4 sm:p-5 ${cardClass}`}>
      <h2 id="checklist-title" className="text-lg font-semibold text-ink">
        Checklist
      </h2>
      <p className="mt-1 text-sm text-ink-muted" role="status">
        {blocked === 0 ? "Ready to publish" : blocked === 1 ? "1 thing left before it can be published" : `${blocked} things left before it can be published`}
        {` · ${wordCount} ${wordCount === 1 ? "word" : "words"}`}
      </p>
      <button type="button" aria-expanded={open} aria-controls="checklist-items" onClick={onToggle} className={`mt-3 lg:hidden ${outlineButton}`}>
        {open ? "Hide the list" : "Show the list"}
      </button>
      <div id="checklist-items" className={open ? "" : "hidden lg:block"}>
      {blocked > 0 ? (
        <>
          <h3 className="mt-4 text-sm font-semibold text-ink">Needed</h3>
          <ul className="mt-1">
            {contentProblem ? <Row field="content" text={contentProblem} needed onOpen={onOpen} /> : null}
            {check.denylistHits.map((hit) => (
              <Row
                key={`${hit.field}-${hit.rule}-${hit.phrase}`}
                field={hit.field}
                text={`Remove "${hit.phrase}". This may not be on the public site`}
                needed
                onOpen={onOpen}
              />
            ))}
            {check.missing.map((issue) => (
              <Row key={`${issue.field}-${issue.message}`} field={issue.field} text={issue.message} needed onOpen={onOpen} />
            ))}
          </ul>
        </>
      ) : null}
      {warnings.length > 0 ? (
        <>
          <h3 className="mt-4 text-sm font-semibold text-ink">Could be better</h3>
          <ul className="mt-1">
            {warnings.map((issue) => (
              <Row key={`${issue.field}-${issue.message}`} field={issue.field} text={issue.message} path={issue.path} onOpen={onOpen} />
            ))}
          </ul>
        </>
      ) : null}
      </div>
    </section>
  );
}

function Row({
  field,
  text,
  path = null,
  needed = false,
  onOpen,
}: {
  field: string;
  text: string;
  path?: string | null;
  needed?: boolean;
  onOpen: (field: string) => void;
}) {
  return (
    <li className="border-b border-line last:border-0">
      <button
        type="button"
        onClick={() => onOpen(field)}
        className="flex min-h-11 w-full items-start gap-2 py-2.5 text-left text-sm text-ink hover:underline"
      >
        <span aria-hidden="true" className={needed ? "text-red-800" : "text-amber-700"}>
          {needed ? "●" : "○"}
        </span>
        <span className="min-w-0 break-words">{text}</span>
      </button>
      {path ? <p className="break-all pb-2 pl-5 text-xs text-ink-muted">{path}</p> : null}
    </li>
  );
}
