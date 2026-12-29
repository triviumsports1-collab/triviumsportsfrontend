"use client";

import { type FormEvent, type ReactNode, useCallback, useState, useSyncExternalStore } from "react";
import { HoneypotField, honeypotFilled } from "@/components/forms/honeypot-field";
import { QuestionFields } from "@/components/forms/question-fields";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { formSentEvent, trackEvent } from "@/lib/analytics/events";
import { fieldErrorMap, isRecord, parseProblem } from "@/lib/api/problem";
import { type PublicForm as PublicFormSlug, type Question, readAnswers } from "@/lib/forms/questions";
import { site } from "@/lib/site";
import { isTurnstileEnabled } from "@/lib/spam/turnstile";

const subscribeToNothing = () => () => {};

/** One public form with its published questions, sent to the API through the site. */
export function PublicForm({
  slug,
  questions,
  fixedAnswers,
  submitLabel,
  onSent,
  children,
}: {
  slug: PublicFormSlug;
  questions: Question[];
  /** Answers the page already knows, sent with those of the visitor. */
  fixedAnswers?: Record<string, string>;
  submitLabel: string;
  onSent: () => void;
  children?: ReactNode;
}) {
  // The form is in the HTML before the scripts run. Sent that early, the browser would put the answers in the address.
  const ready = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setDetail(null);
    if (honeypotFilled(data)) {
      onSent();
      return;
    }
    const answers = readAnswers(questions, data);
    setErrors(answers.errors);
    const wrong = questions.find((question) => answers.errors[question.name]);
    if (wrong) {
      const control = form.elements.namedItem(wrong.name);
      if (control instanceof HTMLElement) control.focus();
      return;
    }
    if (isTurnstileEnabled() && !captchaToken) {
      setDetail("Please wait a moment and try again.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/v1/forms/${slug}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { ...fixedAnswers, ...answers.payload }, captchaToken }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.status !== 201 || !isRecord(body) || typeof body.id !== "string") {
        const problem = parseProblem(body) ?? { detail: undefined };
        setDetail(problem.detail ?? "Could not send the form. Please try again.");
        setErrors(fieldErrorMap(problem));
        setCaptchaReset((value) => value + 1);
        return;
      }
      trackEvent(formSentEvent(slug));
      onSent();
    } catch {
      setDetail(`Could not reach Trivium Sports. Try again, or email ${site.email}.`);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={(event) => void onSubmit(event)} noValidate>
      {children}
      <QuestionFields questions={questions} errors={errors} idPrefix={slug} />
      <ProblemAlert detail={detail} />
      <div>
        <HoneypotField />
        <TurnstileWidget onToken={onToken} resetSignal={captchaReset} />
        <button
          type="submit"
          disabled={!ready || pending}
          aria-busy={pending || undefined}
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-7 text-base font-semibold text-ink hover:bg-brand-ink hover:text-canvas-elevated aria-busy:opacity-60"
        >
          {pending ? "Sending…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
