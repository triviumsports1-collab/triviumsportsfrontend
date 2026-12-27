"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { PublicForm } from "@/components/forms/public-form";
import { type AudiencePath, intakeSlugs } from "@/lib/forms/intake-paths";
import type { Question } from "@/lib/forms/questions";
import { site } from "@/lib/site";

const paths: { id: AudiencePath; title: string; lede: string }[] = [
  {
    id: "coach",
    title: "Coach",
    lede: "OPT, STEM OPT, or already coaching — tell us about your tennis résumé.",
  },
  {
    id: "player",
    title: "Player",
    lede: "Academy placement, training blocks, and competition planning for international professional athletes.",
  },
  {
    id: "club",
    title: "Club or academy",
    lede: "You need tennis coaches on court. We coordinate the rest professionally.",
  },
];

function isPath(value: string | null): value is AudiencePath {
  return value === "coach" || value === "player" || value === "club";
}

const headings: Record<AudiencePath, string> = { coach: "Coach intake", player: "Player intake", club: "Club intake" };

export function IntakeForm({
  forms,
  lockedPath,
  id = "intake",
}: {
  /** The published questions of every path the visitor can choose here. */
  forms: Partial<Record<AudiencePath, Question[]>>;
  lockedPath?: AudiencePath;
  id?: string;
}) {
  const searchParams = useSearchParams();
  const queryPath = searchParams.get("path");
  const [path, setPath] = useState<AudiencePath | null>(lockedPath ?? (isPath(queryPath) ? queryPath : null));
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <div id={id} className="rounded-3xl border border-line bg-canvas-elevated p-8 text-ink">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-deep">Confirmed</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight">Your intake is confirmed.</h2>
        <p className="mt-3 text-base leading-7 text-ink-muted">
          We have your {path} intake. Our tennis team will review it and follow up at the email you
          provided. You can also email {site.email}.
        </p>
      </div>
    );
  }

  return (
    <div id={id} className="rounded-3xl border border-line bg-canvas-elevated p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-deep">Intake</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{path ? headings[path] : "Choose your path"}</h2>
      <p className="mt-2 text-sm leading-6 text-ink-muted">
        {lockedPath
          ? "Complete the questions below. We do not ask you to upload immigration documents on this public form."
          : path
            ? "Answer the questions for this path. Use Change if you selected the wrong audience."
            : "Select a path first. Questions change so we can qualify the conversation properly."}
      </p>

      {!path ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {paths.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex h-full min-h-28 w-full flex-col rounded-2xl border border-line bg-canvas p-5 text-left hover:border-brand"
                onClick={() => setPath(item.id)}
              >
                <span className="text-lg font-semibold text-ink">{item.title}</span>
                <span className="mt-2 text-sm leading-6 text-ink-muted">{item.lede}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8">
          <PublicForm
            key={path}
            slug={intakeSlugs[path]}
            questions={forms[path] ?? []}
            submitLabel="Submit intake"
            onSent={() => setSubmitted(true)}
          >
            {!lockedPath ? (
              <p className="text-sm text-ink-muted">
                Path: <span className="font-semibold text-ink">{path}</span>{" "}
                <button type="button" className="min-h-11 font-medium text-brand-deep underline" onClick={() => setPath(null)}>
                  Change
                </button>
              </p>
            ) : null}
          </PublicForm>
        </div>
      )}
    </div>
  );
}
