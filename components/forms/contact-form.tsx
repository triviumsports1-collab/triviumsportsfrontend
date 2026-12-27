"use client";

import { useState } from "react";
import { PublicForm } from "@/components/forms/public-form";
import type { Question } from "@/lib/forms/questions";
import { site } from "@/lib/site";

export function ContactForm({ questions }: { questions: Question[] }) {
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <p className="rounded-3xl border border-line bg-canvas p-6 text-base leading-7 text-ink-muted">
        Message sent. Our tennis team will follow up at the email you provided. You can also
        reach us directly at{" "}
        <a className="font-medium text-ink underline" href={`mailto:${site.email}`}>
          {site.email}
        </a>
        .
      </p>
    );
  }

  return <PublicForm slug="contact" questions={questions} submitLabel="Send message" onSent={() => setSubmitted(true)} />;
}
