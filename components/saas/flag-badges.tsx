import { flagText } from "@/lib/saas/time-flags";

/** Verification flags as labelled chips (text, not colour alone). Each has its explanation as a tooltip and for screen readers. */
export function FlagBadges({ flags }: { flags?: string[] | null }) {
  if (!flags || flags.length === 0) return null;
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Verification flags">
      {flags.map((code) => {
        const text = flagText(code);
        return (
          <li
            key={code}
            title={text.description}
            className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900"
          >
            <span aria-hidden="true">⚑ </span>
            {text.label}
            {text.description ? <span className="sr-only">: {text.description}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}
