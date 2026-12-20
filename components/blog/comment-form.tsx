"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { REPLY_EVENT, type ReplyTarget } from "@/components/blog/comment-reply";
import { HoneypotField, honeypotFilled } from "@/components/forms/honeypot-field";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";
import { fieldClassName, labelClassName } from "@/components/marketing/page-shell";
import { fieldErrorMap, parseProblem } from "@/lib/api/problem";
import { countLinks, MAX_LINKS } from "@/lib/blog/comment-links";
import { commentCopy } from "@/lib/content/blog";
import { isTurnstileEnabled } from "@/lib/spam/turnstile";

const MAX_BODY = 3000;
const TRY_AGAIN = "We could not send your comment. Please try again in a minute.";

type Errors = Partial<Record<"name" | "email" | "body" | "ageConfirm", string>>;

/** Checks the browser can make before sending. The API checks everything again. */
function check(data: FormData, notify: boolean): Errors {
  const errors: Errors = {};
  const name = String(data.get("name") ?? "").trim();
  const body = String(data.get("body") ?? "").trim();
  const email = String(data.get("email") ?? "").trim();
  if (name.length < 2) {
    errors.name = "Enter your name";
  }
  if (body.length < 2) {
    errors.body = "Write a comment first";
  } else if (body.length > MAX_BODY) {
    errors.body = "Use up to 3,000 characters";
  } else if (countLinks(body) > MAX_LINKS) {
    errors.body = `Use up to ${MAX_LINKS} links`;
  }
  if (notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter the email address to write to";
  }
  if (data.get("ageConfirm") !== "on") {
    errors.ageConfirm = "Confirm that you are 18 or older";
  }
  return errors;
}

/** The comment form. Every comment waits for a moderator; the writer only ever sees "awaiting moderation". */
export function CommentForm({ slug }: { slug: string }) {
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [notify, setNotify] = useState(false);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function answer(event: Event) {
      const target = (event as CustomEvent<ReplyTarget>).detail;
      setSent(false);
      setProblem(null);
      setReplyTo(target);
      requestAnimationFrame(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        bodyRef.current?.focus({ preventScroll: true });
      });
    }
    window.addEventListener(REPLY_EVENT, answer);
    return () => window.removeEventListener(REPLY_EVENT, answer);
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (honeypotFilled(data)) {
      setSent(true);
      return;
    }
    const found = check(data, notify);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setProblem(null);
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (isTurnstileEnabled() && !captchaToken) {
      setProblem("Please wait a moment and try again.");
      return;
    }
    setProblem(null);
    setPending(true);
    try {
      const response = await fetch("/api/blog/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          name: String(data.get("name") ?? "").trim(),
          body: String(data.get("body") ?? "").trim(),
          email: notify ? String(data.get("email") ?? "").trim() : null,
          notifyMe: notify,
          ageConfirm: true,
          parentId: replyTo?.id ?? null,
          captchaToken,
          website: "",
        }),
      });
      if (response.status === 202) {
        if (bodyRef.current) {
          bodyRef.current.value = "";
        }
        setReplyTo(null);
        setSent(true);
        requestAnimationFrame(() => headingRef.current?.focus());
        return;
      }
      const parsed = parseProblem(await response.json().catch(() => null));
      const all: Record<string, string> = { ...fieldErrorMap(parsed) };
      if (parsed?.field && parsed.detail) {
        all[parsed.field] = parsed.detail;
      }
      const shown: Errors = {};
      for (const key of ["name", "email", "body", "ageConfirm"] as const) {
        if (all[key]) {
          shown[key] = all[key];
        }
      }
      setErrors(shown);
      setProblem(Object.keys(shown).length > 0 ? null : response.status >= 500 ? TRY_AGAIN : (parsed?.detail ?? TRY_AGAIN));
    } catch {
      setProblem(TRY_AGAIN);
    } finally {
      setPending(false);
      setCaptchaReset((value) => value + 1);
    }
  }

  const described = (field: keyof Errors, hint?: boolean) =>
    errors[field] ? `comment-${field}-error` : hint ? `comment-${field}-hint` : undefined;

  return (
    <div className="mt-10 rounded-3xl border border-line bg-canvas p-5 sm:p-8">
      <h3 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight text-ink outline-none">
        {commentCopy.formHeading}
      </h3>
      {sent ? (
        <div role="status" className="mt-4 space-y-4">
          <p className="text-base leading-7 text-ink">{commentCopy.sent}</p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink hover:border-brand"
          >
            {commentCopy.another}
          </button>
        </div>
      ) : null}
      <form
        ref={formRef}
        hidden={sent}
        className="mt-4 scroll-mt-24 space-y-5"
        onSubmit={(event) => void onSubmit(event)}
        noValidate
      >
        <p className="text-sm leading-6 text-ink-muted">{commentCopy.rules}</p>
        {replyTo ? (
          <p className="flex flex-wrap items-center gap-x-3 rounded-2xl border border-line bg-white px-4 py-2 text-sm text-ink">
            <span>
              {commentCopy.replyingTo} <strong className="break-words">{replyTo.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
              {commentCopy.cancelReply}
            </button>
          </p>
        ) : null}
        <div>
          <label className={labelClassName} htmlFor="comment-name">
            {commentCopy.nameLabel}
          </label>
          <input
            id="comment-name"
            name="name"
            maxLength={80}
            autoComplete="name"
            className={fieldClassName}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={described("name", true)}
          />
          <Note id="comment-name" error={errors.name} hint={commentCopy.nameHint} />
        </div>
        <div>
          <label className={labelClassName} htmlFor="comment-body">
            {commentCopy.bodyLabel}
          </label>
          <textarea
            ref={bodyRef}
            id="comment-body"
            name="body"
            rows={5}
            maxLength={MAX_BODY}
            className={`${fieldClassName} py-3`}
            aria-invalid={errors.body ? true : undefined}
            aria-describedby={described("body")}
          />
          <Note id="comment-body" error={errors.body} />
        </div>
        <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            name="notifyMe"
            checked={notify}
            onChange={(event) => setNotify(event.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-brand"
          />
          <span>{commentCopy.notifyLabel}</span>
        </label>
        {notify ? (
          <div>
            <label className={labelClassName} htmlFor="comment-email">
              {commentCopy.emailLabel}
            </label>
            <input
              id="comment-email"
              name="email"
              type="email"
              maxLength={254}
              autoComplete="email"
              className={fieldClassName}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={described("email", true)}
            />
            <Note id="comment-email" error={errors.email} hint={commentCopy.emailHint} />
          </div>
        ) : null}
        <div>
          <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
            <input
              type="checkbox"
              name="ageConfirm"
              className="mt-0.5 size-5 shrink-0 accent-brand"
              aria-invalid={errors.ageConfirm ? true : undefined}
              aria-describedby={described("ageConfirm")}
            />
            <span>{commentCopy.ageLabel}</span>
          </label>
          <Note id="comment-ageConfirm" error={errors.ageConfirm} />
        </div>
        <p className="text-sm leading-6 text-ink-muted">
          {commentCopy.privacyBefore}{" "}
          <a href="/privacy" className="font-medium text-ink underline underline-offset-4">
            {commentCopy.privacyLink}
          </a>
          .
        </p>
        {problem ? (
          <p className="text-sm font-medium text-red-800" role="alert">
            {problem}
          </p>
        ) : null}
        <div>
          <HoneypotField />
          <TurnstileWidget onToken={onToken} resetSignal={captchaReset} />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-7 text-base font-semibold text-ink hover:bg-brand-deep hover:text-canvas-elevated disabled:opacity-60"
          >
            {pending ? commentCopy.sending : commentCopy.submit}
          </button>
        </div>
      </form>
    </div>
  );
}

function Note({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
      {hint}
    </p>
  ) : null;
}
