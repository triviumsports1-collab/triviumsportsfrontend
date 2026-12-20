"use client";

import { useState } from "react";
import { createAiDraftAction, decideAiDraftAction, type AiDraftTarget } from "@/lib/saas/actions";
import type { AiDraft } from "@/lib/api/types";

/**
 * One AI text draft. It is labelled as AI-written, editable, and goes nowhere by itself: accepting records
 * the person's version, which they then copy and use.
 */
export function AiDraftPanel({ target, label }: { target: AiDraftTarget; label: string }) {
  const [draft, setDraft] = useState<AiDraft | null>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create() {
    setPending(true);
    setError(null);
    const result = await createAiDraftAction(target);
    setPending(false);
    if (!result.ok || !result.draft) {
      setError(result.problem?.detail ?? "No draft this time");
      return;
    }
    setDraft(result.draft);
    setText(result.draft.text);
    setCopied(false);
  }

  async function decide(decision: "accept" | "discard") {
    if (!draft) return;
    setPending(true);
    setError(null);
    const result = await decideAiDraftAction(draft.id, decision, text);
    setPending(false);
    if (!result.ok || !result.draft) {
      setError(result.problem?.detail ?? "Could not save");
      return;
    }
    setDraft(decision === "accept" ? result.draft : null);
  }

  return (
    <div className="grid gap-2 text-sm">
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {draft === null ? (
        <button
          type="button"
          disabled={pending}
          onClick={create}
          className="min-h-11 justify-self-start rounded-full border border-line px-4 font-medium disabled:opacity-60"
        >
          {pending ? "Writing a draft…" : label}
        </button>
      ) : draft.status === "ACCEPTED" ? (
        <div className="grid gap-2 rounded-xl border border-line p-3">
          <p className="whitespace-pre-wrap">{draft.text}</p>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(draft.text).then(
                () => setCopied(true),
                () => setError("Could not copy. Select the text instead."),
              );
            }}
            className="min-h-11 justify-self-start rounded-full border border-line px-4 font-medium"
          >
            {copied ? "Copied" : "Copy text"}
          </button>
        </div>
      ) : (
        <div className="grid gap-2 rounded-xl border border-dashed border-line p-3">
          <label className="grid gap-1 font-medium">
            AI-written draft. Check every fact and edit it before using it. Nothing is sent.
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={4000}
              className="min-h-32 w-full rounded-xl border border-line px-3 py-2 font-normal"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || text.trim().length === 0}
              onClick={() => decide("accept")}
              className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
            >
              I checked it, keep it
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => decide("discard")}
              className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
