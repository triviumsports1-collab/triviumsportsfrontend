"use client";

import { useState } from "react";
import { useToast } from "@/components/saas/toast";
import { clubAskCoachAction, clubReplyAction } from "@/lib/saas/actions";
import type { QueryCategory, Timesheet } from "@/lib/api/types";
import { QUERY_CATEGORIES } from "@/lib/saas/review-thread";

const MIN_REPLY = 10;
const TAB = "min-h-11 rounded-full border px-4 text-sm font-medium";

/** What the club can do about Trivium's question: answer it, or ask the coach first. */
export function ClubReplyForm({ timesheet }: { timesheet: Timesheet }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="grid w-full gap-2">
      <div role="group" aria-label="Reply to Trivium or ask the coach" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={!asking}
          onClick={() => setAsking(false)}
          className={`${TAB} ${asking ? "border-line bg-white" : "border-brand bg-brand text-ink"}`}
        >
          Answer Trivium
        </button>
        <button
          type="button"
          aria-pressed={asking}
          onClick={() => setAsking(true)}
          className={`${TAB} ${asking ? "border-brand bg-brand text-ink" : "border-line bg-white"}`}
        >
          Ask the coach
        </button>
      </div>
      {asking ? <AskCoachForm timesheet={timesheet} /> : <AnswerTriviumForm timesheet={timesheet} />}
    </div>
  );
}

function AskCoachForm({ timesheet }: { timesheet: Timesheet }) {
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState<QueryCategory | "">("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = question.trim().length < MIN_REPLY;
  const helpId = `ask-coach-help-${timesheet.id}`;

  return (
    <form
      className="grid w-full gap-2 rounded-xl border border-line p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (tooShort) return;
        setPending(true);
        setError(null);
        const result = await clubAskCoachAction(timesheet.id, question.trim(), timesheet.version, category || undefined);
        setPending(false);
        if (result.ok) toast("Question sent to the coach.");
        else setError(result.problem?.detail ?? "Could not send your question");
      }}
    >
      <h3 className="font-medium">Ask the coach</h3>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="text-sm font-medium">
        What is the question about?
        <select
          value={category}
          required
          onChange={(event) => setCategory(event.target.value as QueryCategory | "")}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
        >
          <option value="">Choose…</option>
          {QUERY_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Your question (the coach and Trivium will see this)
        <textarea
          name="question"
          value={question}
          required
          maxLength={512}
          aria-describedby={helpId}
          onChange={(event) => setQuestion(event.target.value)}
          className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
        />
      </label>
      <p id={helpId} className="text-sm text-ink-muted">
        {question.length > 0 && tooShort
          ? `Please write at least ${MIN_REPLY} characters.`
          : "The coach can correct the times. Their answer comes back to you, then you resubmit to Trivium."}
      </p>
      <button
        type="submit"
        disabled={pending || tooShort}
        className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
      >
        {pending ? "Sending…" : "Send to the coach"}
      </button>
    </form>
  );
}

/** Answer Trivium's question and send the entry back to them. Only the coach can change the hours. */
export function AnswerTriviumForm({ timesheet }: { timesheet: Timesheet }) {
  const toast = useToast();
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = reply.trim().length < MIN_REPLY;
  const helpId = `club-reply-help-${timesheet.id}`;

  return (
    <form
      className="grid w-full gap-2 rounded-xl border border-line p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (tooShort) return;
        setPending(true);
        setError(null);
        const result = await clubReplyAction(timesheet.id, reply.trim(), timesheet.version);
        setPending(false);
        if (result.ok) toast("Answer sent to Trivium.");
        else setError(result.problem?.detail ?? "Could not send your answer");
      }}
    >
      <h3 className="font-medium">Answer Trivium and resubmit</h3>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="text-sm font-medium">
        Your answer (Trivium and the coach will see this)
        <textarea
          name="reply"
          value={reply}
          required
          maxLength={1024}
          aria-describedby={helpId}
          onChange={(event) => setReply(event.target.value)}
          className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
        />
      </label>
      <p id={helpId} className="text-sm text-ink-muted">
        {reply.length > 0 && tooShort
          ? `Please write at least ${MIN_REPLY} characters.`
          : "If the times are wrong, ask the coach first: only the coach can correct them."}
      </p>
      <button
        type="submit"
        disabled={pending || tooShort}
        className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
      >
        {pending ? "Sending…" : "Answer and resubmit"}
      </button>
    </form>
  );
}
