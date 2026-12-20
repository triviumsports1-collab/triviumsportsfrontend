/** Addresses of the public blog. The API builds the same ones (BlogPaths.java). */
export const BLOG_PATH = "/blog";
export const SEARCH_PATH = "/blog/search";

export function isSlug(value: string): boolean {
  return value.length <= 100 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
}

/** "2" is a page number; "02", "0" and "two" are not, so each page has one address. */
export function pageOf(value: string | undefined): number | null {
  return value !== undefined && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : null;
}

/** Splits what follows /blog/category, /blog/tag or /blog/author into slugs and a page number. */
export function parseArchive(segments: string[], maxSlugs: number): { slugs: string[]; page: number } | null {
  const at = segments.indexOf("page");
  const slugs = at < 0 ? segments : segments.slice(0, at);
  const page = at < 0 ? 1 : at === segments.length - 2 ? pageOf(segments[at + 1]) : null;
  if (page === null || slugs.length === 0 || slugs.length > maxSlugs || !slugs.every(isSlug)) {
    return null;
  }
  return { slugs, page };
}

export function pagePath(base: string, page: number): string {
  return page <= 1 ? base : `${base}/page/${page}`;
}
