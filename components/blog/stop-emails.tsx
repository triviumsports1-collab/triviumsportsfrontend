"use client";

import { useState, useSyncExternalStore } from "react";
import { parseProblem } from "@/lib/api/problem";
import { commentCopy } from "@/lib/content/blog";

const TRY_AGAIN = "That did not go through. Please try again in a minute.";

function onHashChange(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

/** The key after # in the email link; "" when there is none. */
function readKey(): string {
  const key = window.location.hash.slice(1);
  return /^[A-Za-z0-9_-]{20,200}$/.test(key) ? key : "";
}

/** Stops comment emails with the key from the email link. Waits for a click, so mail scanners that open links change nothing. */
export function StopEmails() {
  // null on the server, which never sees the key.
  const token = useSyncExternalStore(onHashChange, readKey, () => null);
  const [state, setState] = useState<"ready" | "pending" | "done">("ready");
  const [problem, setProblem] = useState<string | null>(null);

  async function stop() {
    setState("pending");
    setProblem(null);
    try {
      const response = await fetch("/api/blog/comments/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (response.status === 204) {
        setState("done");
        // The key has done its job; take it out of the address bar and history.
        window.history.replaceState(null, "", window.location.pathname);
        return;
      }
      const parsed = parseProblem(await response.json().catch(() => null));
      setProblem(response.status >= 500 ? TRY_AGAIN : (parsed?.detail ?? TRY_AGAIN));
    } catch {
      setProblem(TRY_AGAIN);
    }
    setState("ready");
  }

  if (state === "done") {
    return (
      <p role="status" className="mt-4 text-base leading-7 text-ink">
        {commentCopy.stopDone}
      </p>
    );
  }
  if (token === null) {
    return null;
  }
  if (token === "") {
    return <p className="mt-4 text-base leading-7 text-ink-muted">{commentCopy.stopMissing}</p>;
  }
  return (
    <div className="mt-4 space-y-5">
      <p className="text-base leading-7 text-ink-muted">{commentCopy.stopLede}</p>
      {problem ? (
        <p role="alert" className="text-sm font-medium text-red-800">
          {problem}
        </p>
      ) : null}
      <button
        type="button"
        disabled={state === "pending"}
        onClick={() => void stop()}
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-7 text-base font-semibold text-ink hover:bg-brand-deep hover:text-canvas-elevated disabled:opacity-60"
      >
        {state === "pending" ? commentCopy.sending : commentCopy.stopButton}
      </button>
    </div>
  );
}
