import type { CheckResult } from "@/lib/blog/types";

/** Why a change did not go through, in words for the person who tried. */
export type Failure = {
  ok: false;
  detail?: string;
  fieldErrors?: Record<string, string>;
  /** One field the answer is about, for example "slug". */
  field?: string;
  signedOut?: boolean;
  /** Someone else saved first. */
  conflict?: { currentVersion: number; changedBy: string | null; changedAt: string | null };
  /** Another address that is free. */
  suggestion?: string;
  check?: CheckResult;
  /** Where a picture is used. */
  uses?: string[];
  /** Posts that need a new place before this can be deleted. */
  posts?: number;
};

export type Result<T = null> = { ok: true; data: T } | Failure;

export const TRY_AGAIN = "That did not go through. Check your connection and try again.";

/** For a call that never reached the server. */
export function offline(): Failure {
  return { ok: false, detail: TRY_AGAIN };
}
