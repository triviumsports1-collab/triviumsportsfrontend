import type { Step, StepState } from "@/lib/saas/finance-history";

const LOOK: Record<StepState, { mark: string; said: string; look: string }> = {
  done: { mark: "✓", said: "Done", look: "border-brand-deep bg-brand text-ink" },
  now: { mark: "●", said: "Now", look: "border-brand-deep bg-white text-brand-ink" },
  blocked: { mark: "!", said: "Waiting for someone else", look: "border-amber-300 bg-amber-50 text-amber-900" },
  later: { mark: "○", said: "Later", look: "border-line bg-white text-ink-muted" },
  stopped: { mark: "–", said: "Stopped", look: "border-line bg-canvas text-ink-muted" },
};

/** The steps a record goes through: who took each one, when, and what the next one waits for. */
export function Steps({ label, steps }: { label: string; steps: Step[] }) {
  return (
    <ol aria-label={label} className="grid gap-4 rounded-2xl border border-line bg-white p-4 text-sm md:auto-cols-fr md:grid-flow-col">
      {steps.map((step) => {
        const { mark, said, look } = LOOK[step.state];
        return (
          <li key={step.label} aria-current={step.state === "now" || step.state === "blocked" ? "step" : undefined} className="flex gap-3">
            <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold ${look}`}>
              {mark}
            </span>
            <span className="min-w-0">
              <span className={`block font-semibold ${step.state === "later" ? "text-ink-muted" : "text-ink"}`}>{step.label}</span>
              <span className="block text-ink-muted">{said}</span>
              {step.note ? <span className="mt-1 block break-words text-ink-muted">{step.note}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
