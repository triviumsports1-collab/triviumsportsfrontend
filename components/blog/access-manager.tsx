"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cardClass, inputClass, labelClass, Pill } from "@/components/blog/ui";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { setBlogAccessAction } from "@/lib/blog/actions";
import { headline } from "@/lib/blog/field-errors";
import { offline, type Failure } from "@/lib/blog/result";
import type { BlogRole, BlogStaff } from "@/lib/blog/types";

const ROLES: { value: BlogRole; label: string }[] = [
  { value: "AUTHOR", label: "Author: writes own drafts" },
  { value: "EDITOR", label: "Editor: all posts, categories and authors" },
  { value: "MODERATOR", label: "Moderator: comments only" },
];

/** @param comments whether comments are switched on, so the email choice means something */
export function AccessManager({ people, comments }: { people: BlogStaff[]; comments: boolean }) {
  return (
    <ul className={`divide-y divide-line ${cardClass}`}>
      {people.map((person) => (
        <li key={person.userId} className="px-4 py-4">
          <Person person={person} comments={comments} />
        </li>
      ))}
    </ul>
  );
}

function Person({ person, comments }: { person: BlogStaff; comments: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const admin = ["ADMIN", "PLATFORM_ADMIN", "SUPER_ADMIN"].includes(person.accountRole);

  const role = person.blogRole;
  const canNotify = comments && (admin || role === "EDITOR" || role === "MODERATOR");

  async function change(next: { role: BlogRole | null; notify: boolean }) {
    setPending(true);
    setProblem(null);
    setSaved(false);
    const notify = next.notify && (admin || next.role === "EDITOR" || next.role === "MODERATOR");
    const result = await setBlogAccessAction(person.userId, { role: next.role, notify }).catch(offline);
    setPending(false);
    setSaved(result.ok);
    setProblem(result.ok ? null : result);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 break-words font-medium text-ink">{person.email}</p>
      {admin ? (
        <Pill>Admin: full access</Pill>
      ) : (
        <label className={`${labelClass} w-full sm:w-80`}>
          <span className="sr-only">Blog access for {person.email}</span>
          <select
            value={role ?? ""}
            disabled={pending}
            onChange={(event) =>
              void change({ role: (event.target.value || null) as BlogRole | null, notify: person.notifyComments })
            }
            className={inputClass}
          >
            <option value="">No access</option>
            {ROLES.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {canNotify ? (
        <label className="flex min-h-11 w-full items-center gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={person.notifyComments}
            disabled={pending}
            onChange={(event) => void change({ role, notify: event.target.checked })}
            className="size-5 shrink-0 accent-brand"
          />
          <span>
            Email about comments waiting for a decision<span className="sr-only"> to {person.email}</span>
          </span>
        </label>
      ) : null}
      <div className="w-full empty:hidden">
        <ProblemAlert detail={headline(problem)} />
      </div>
      <p role="status" className="w-full text-sm text-ink-muted empty:hidden">
        {saved ? "Saved" : ""}
      </p>
    </div>
  );
}
