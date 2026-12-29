"use client";

import { useState } from "react";
import { PublicForm } from "@/components/forms/public-form";
import type { Question } from "@/lib/forms/questions";

const questions: Question[] = [{ name: "email", label: "E-mail", kind: "email", required: true, options: [], autoComplete: "email" }];

/** Sent with the contact form, so the request arrives with the other enquiries. */
const answers = {
  audience: "club",
  message: "Request from the job description templates page: this club would like help filling a role.",
};

export function HiringHelpForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <p role="status" className="text-base leading-7 text-ink-muted">
        Message sent. Our tennis team will follow up at the email you provided.
      </p>
    );
  }
  return <PublicForm slug="contact" questions={questions} fixedAnswers={answers} submitLabel="Contact me about hiring" onSent={() => setSent(true)} />;
}
