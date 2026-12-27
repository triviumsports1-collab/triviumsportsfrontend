/** Shared looks for controls that are plain elements. Use these instead of writing the classes again. */
export const primaryButton =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-brand px-4 text-sm font-semibold text-ink hover:bg-brand/85 disabled:opacity-60";
export const outlineButton =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand disabled:opacity-60";
export const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink aria-invalid:border-red-600 disabled:bg-canvas disabled:text-ink-muted";
export const areaClass = `${inputClass} min-h-20 py-2`;
export const textLink = "font-medium text-ink underline decoration-brand underline-offset-4";
