"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Field, inputClass, primaryButton } from "@/components/blog/ui";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { createPostAction } from "@/lib/blog/actions";
import { headline } from "@/lib/blog/field-errors";
import { offline, type Failure } from "@/lib/blog/result";

export function NewPostForm() {
  const router = useRouter();
  const id = useId();
  const [title, setTitle] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  return (
    <form
      className="max-w-2xl space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setProblem(null);
        const result = await createPostAction(title.trim()).catch(offline);
        if (result.ok) {
          router.replace(`/dashboard/blog/posts/${result.data.id}`);
          return;
        }
        setPending(false);
        setProblem(result);
      }}
    >
      <ProblemAlert detail={headline(problem)} />
      <Field id={id} label="Title" hint="You can change it later. The address is made from it.">
        <input
          id={id}
          value={title}
          required
          autoFocus
          maxLength={200}
          aria-describedby={`${id}-note`}
          onChange={(event) => setTitle(event.target.value)}
          className={inputClass}
        />
      </Field>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "One moment…" : "Start writing"}
      </button>
    </form>
  );
}
