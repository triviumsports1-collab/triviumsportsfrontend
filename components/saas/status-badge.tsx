import type { Badge, Tone } from "@/lib/saas/status";

const LOOK: Record<Tone, { mark: string; look: string }> = {
  good: { mark: "✓", look: "border-brand/50 bg-brand/15 text-ink" },
  waiting: { mark: "◔", look: "border-amber-300 bg-amber-50 text-amber-900" },
  problem: { mark: "!", look: "border-red-200 bg-red-50 text-red-800" },
  active: { mark: "•", look: "border-line bg-canvas text-ink" },
  quiet: { mark: "–", look: "border-line bg-white text-ink-muted" },
};

/** The one badge for every status. Words and tone come from lib/saas/status.ts; the mark means colour is never the only sign. */
export function StatusBadge({ label, tone, title }: Badge & { title?: string }) {
  const { mark, look } = LOOK[tone];
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${look}`}
    >
      <span aria-hidden="true">{mark}</span>
      <span>{label}</span>
    </span>
  );
}
