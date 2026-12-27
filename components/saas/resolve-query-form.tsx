"use client";

import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { resolveQueryAction, type ResolveQueryInput } from "@/lib/saas/actions";
import type { Timesheet } from "@/lib/api/types";
import { wallClock } from "@/lib/saas/review-thread";

const MIN_REPLY = 10;
const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-base";

/**
 * Answer the club's question, correct the entry if needed and resubmit, in one step. When Trivium asked the club, the
 * answer goes to the club, which resubmits to Trivium. Only fields the coach changed
 * are sent: clocked times have seconds this form does not show, and those must not move by themselves.
 */
export function ResolveQueryForm({ timesheet }: { timesheet: Timesheet }) {
  const toast = useToast();
  const zone = timesheet.timeZone;
  const start = timesheet.startedAt && zone ? wallClock(timesheet.startedAt, zone) : null;
  const end = timesheet.endedAt && zone ? wallClock(timesheet.endedAt, zone) : null;
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [reply, setReply] = useState("");
  const [ambiguity, setAmbiguity] = useState<{ which: "start" | "end"; offsets: string[] } | null>(null);
  const [offsets, setOffsets] = useState<{ start?: string; end?: string }>({});
  const tooShort = reply.trim().length < MIN_REPLY;

  function resetOffsets() {
    setAmbiguity(null);
    setOffsets({});
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tooShort) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    const input: ResolveQueryInput = { reply: reply.trim(), version: timesheet.version };
    if (start && end) {
      const startLocal = `${text("startDate")}T${text("startTime")}`;
      const endLocal = `${text("endDate")}T${text("endTime")}`;
      if (startLocal !== `${start.date}T${start.time}`) {
        input.startedAtLocal = startLocal;
        input.startOffset = offsets.start;
      }
      if (endLocal !== `${end.date}T${end.time}`) {
        input.endedAtLocal = endLocal;
        input.endOffset = offsets.end;
      }
      const breakMinutes = Number(text("breakMinutes") || 0);
      if (breakMinutes !== (timesheet.breakMinutes ?? 0)) input.breakMinutes = breakMinutes;
    } else {
      if (text("periodStart") !== timesheet.periodStart) input.periodStart = text("periodStart");
      if (text("periodEnd") !== timesheet.periodEnd) input.periodEnd = text("periodEnd");
      if (Number(text("minutesWorked")) !== timesheet.minutesWorked) input.minutesWorked = Number(text("minutesWorked"));
    }
    if (text("notes") !== (timesheet.notes ?? "")) input.notes = text("notes");

    setPending(true);
    const result = await resolveQueryAction(timesheet.id, input);
    setPending(false);
    if (!result.ok) {
      const choices = result.problem?.ambiguousOffsets;
      if (choices && choices.length > 1) {
        setAmbiguity({ which: result.problem?.field === "endOffset" ? "end" : "start", offsets: choices });
      }
      setDetail(result.problem?.detail ?? "Could not resubmit");
      setFields(result.fieldErrors ?? {});
      return;
    }
    toast(timesheet.triviumAsks ? "Answer sent to your club." : "Answer sent. Your club reviews the entry again.");
  }

  return (
    <form onSubmit={onSubmit} className="grid w-full gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
      <ProblemAlert detail={detail} fieldErrors={fields} />
      <p className="text-sm text-ink-muted sm:col-span-2">
        Correct anything that is wrong, or leave it as it is and explain.
        {timesheet.triviumAsks ? " Your answer goes to your club, which sends the entry back to Trivium." : ""}
        {zone ? ` Times are as the clock showed at the venue (${zone.replaceAll("_", " ")}).` : ""}
      </p>
      {start && end ? (
        <>
          <label className="text-sm font-medium">
            Start date
            <input name="startDate" type="date" required defaultValue={start.date} onChange={resetOffsets} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            Start time
            <input name="startTime" type="time" required defaultValue={start.time} onChange={resetOffsets} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            End date
            <input name="endDate" type="date" required defaultValue={end.date} onChange={resetOffsets} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            End time
            <input name="endTime" type="time" required defaultValue={end.time} onChange={resetOffsets} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            Unpaid break (minutes)
            <input name="breakMinutes" type="number" min={0} max={600} defaultValue={timesheet.breakMinutes ?? 0} className={FIELD} />
          </label>
        </>
      ) : (
        <>
          <label className="text-sm font-medium">
            First day
            <input name="periodStart" type="date" required defaultValue={timesheet.periodStart} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            Last day
            <input name="periodEnd" type="date" required defaultValue={timesheet.periodEnd} className={FIELD} />
          </label>
          <label className="text-sm font-medium">
            Minutes worked
            <input name="minutesWorked" type="number" min={1} required defaultValue={timesheet.minutesWorked} className={FIELD} />
          </label>
        </>
      )}
      {ambiguity ? (
        <fieldset className="grid gap-2 rounded-xl border border-line p-3 text-sm sm:col-span-2">
          <legend className="px-1 font-medium">The {ambiguity.which} time happened twice that night. Which one?</legend>
          {ambiguity.offsets.map((offset, index) => (
            <label key={offset} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name={`${ambiguity.which}Offset`}
                value={offset}
                checked={offsets[ambiguity.which] === offset}
                onChange={() => setOffsets((current) => ({ ...current, [ambiguity.which]: offset }))}
              />
              {index === 0 ? "The first time" : "The second time"} <span className="text-ink-muted">UTC{offset}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <label className="text-sm font-medium sm:col-span-2">
        Work notes (optional)
        <textarea
          name="notes"
          maxLength={4000}
          defaultValue={timesheet.notes ?? ""}
          className="mt-1 min-h-16 w-full rounded-xl border border-line px-3 py-2"
        />
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        {timesheet.triviumAsks ? "Your answer (the club and Trivium will see this)" : "Your answer (the club will see this)"}
        <textarea
          name="reply"
          value={reply}
          maxLength={1024}
          required
          onChange={(event) => setReply(event.target.value)}
          className="mt-1 min-h-20 w-full rounded-xl border border-line px-3 py-2"
        />
      </label>
      {reply.length > 0 && tooShort ? (
        <p className="text-sm text-ink-muted sm:col-span-2">Please write at least {MIN_REPLY} characters.</p>
      ) : null}
      <button
        type="submit"
        disabled={pending || tooShort}
        className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-ink disabled:opacity-60 sm:justify-self-start"
      >
        {pending ? "Sending…" : timesheet.triviumAsks ? "Send to your club" : "Answer and resubmit"}
      </button>
    </form>
  );
}
