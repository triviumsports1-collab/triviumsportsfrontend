import { outlineButton } from "@/lib/ui-classes";

/** Searches a list through its address. `keep` holds the other filters; the page number starts again. */
export function SearchForm({ q, placeholder, keep = {} }: { q: string; placeholder: string; keep?: Record<string, string | undefined> }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3">
      {Object.entries(keep).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <label className="min-w-0 flex-1 basis-64 text-sm font-medium sm:max-w-md">
        Search
        <input
          key={q}
          type="search"
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder={placeholder}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base font-normal"
        />
      </label>
      <button type="submit" className={outlineButton}>
        Search
      </button>
    </form>
  );
}
