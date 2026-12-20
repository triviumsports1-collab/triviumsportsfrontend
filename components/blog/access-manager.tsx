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

export function AccessManager({ people }: { people: BlogStaff[] }) {
  return (
    <ul className={`divide-y divide-line ${cardClass}`}>
      {people.map((person) => (
        <li key={person.userId} className="px-4 py-4">
          <Person person={person} />
        </li>
      ))}
    </ul>
  );
}

function Person({ person }: { person: BlogStaff }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const admin = ["ADMIN", "PLATFORM_ADMIN", "SUPER_ADMIN"].includes(person.accountRole);

  async function change(value: string) {
    setPending(true);
    setProblem(null);
    setSaved(false);
    const result = await setBlogAccessAction(person.userId, (value || null) as BlogRole | null).catch(offline);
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
            value={person.blogRole ?? ""}
            disabled={pending}
            onChange={(event) => void change(event.target.value)}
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
      <div className="w-full empty:hidden">
        <ProblemAlert detail={headline(problem)} />
      </div>
      <p role="status" className="w-full text-sm text-ink-muted empty:hidden">
        {saved ? "Saved" : ""}
      </p>
    </div>
  );
}
