"use client";

import type { ReactNode } from "react";
import { ConfirmDialog as Ask } from "@/components/saas/confirm-dialog";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { offline, TRY_AGAIN, type Failure, type Result } from "@/lib/blog/result";

/** The shared confirmation, for blog actions: it also lists where something is still used. */
export function ConfirmDialog<T>({
  action,
  onDone,
  ...dialog
}: {
  eyebrow: string;
  title: string;
  confirm: string;
  ready?: boolean;
  action: () => Promise<Result<T>>;
  onDone: (data: T) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  async function run() {
    const result = await action().catch(offline);
    if (!result.ok) return <Problem failure={result} />;
    onDone(result.data);
    return null;
  }
  return <Ask {...dialog} run={run} />;
}

function Problem({ failure }: { failure: Failure }) {
  const hasFields = Object.keys(failure.fieldErrors ?? {}).length > 0;
  return (
    <>
      <ProblemAlert detail={failure.detail ?? (hasFields ? null : TRY_AGAIN)} fieldErrors={failure.fieldErrors} />
      {failure.uses?.length ? (
        <ul className="mt-2 list-disc pl-5 text-sm text-ink">
          {failure.uses.map((use) => (
            <li key={use}>{use}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
