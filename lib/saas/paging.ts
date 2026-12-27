/** One page of a list that is loaded completely. Pages count from 1, as people see them in the address. */
export type Slice<T> = { items: T[]; page: number; pages: number; from: number; to: number; total: number };

/** `wanted` comes from the address: anything that is not a page of this list gives the nearest one. */
export function slicePage<T>(rows: readonly T[], wanted: string | string[] | undefined, size: number): Slice<T> {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const asked = typeof wanted === "string" ? Number.parseInt(wanted, 10) : 1;
  const page = Math.min(pages, Math.max(1, Number.isFinite(asked) ? asked : 1));
  const start = (page - 1) * size;
  const items = rows.slice(start, start + size);
  return { items, page, pages, from: rows.length === 0 ? 0 : start + 1, to: start + items.length, total: rows.length };
}

/** An address with only the parts that differ from the default. */
export function withQuery(path: string, query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

/** The page in the address (from 1) as the API counts it (from 0). */
export function apiPage(wanted: string | string[] | undefined): number {
  const asked = typeof wanted === "string" ? Number.parseInt(wanted, 10) : 1;
  return Number.isFinite(asked) && asked > 1 ? asked - 1 : 0;
}

/** One page as the API returns it (its pages count from 0), for `Pager`. */
export function serverSlice<T>({ content, page, size, totalElements }: { content: T[]; page: number; size: number; totalElements: number }): Slice<T> {
  const start = page * size;
  const pages = Math.max(1, Math.ceil(totalElements / size));
  return {
    items: content,
    // Past the end (an old link): "Previous" then leads to the last page.
    page: Math.min(page + 1, pages + 1),
    pages,
    from: content.length === 0 ? 0 : start + 1,
    to: start + content.length,
    total: totalElements,
  };
}
