/** Link addresses a post may contain. The API has the same rules (ContentRenderer.java) and the final say. */

const SITE = /^https?:\/\/(www\.)?triviumsports\.com(?=\/|$)/i;

/** Tidies what someone typed or pasted: adds https, and shortens addresses of this site. */
export function normalizeLink(raw: string): string {
  const value = raw.trim();
  if (SITE.test(value)) {
    return value.replace(SITE, "") || "/";
  }
  if (/^http:\/\//i.test(value)) {
    return `https://${value.slice(7)}`;
  }
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i.test(value)) {
    return `mailto:${value}`;
  }
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(value) ? `https://${value}` : value;
}

export function isAllowedLink(href: string): boolean {
  if (href.length > 2000 || /[\s\\\u0000-\u001f\u007f]/.test(href)) {
    return false;
  }
  return (
    (href.startsWith("https://") && href.length > 8) ||
    (href.startsWith("mailto:") && href.length > 7) ||
    (href.startsWith("/") && !href.startsWith("//")) ||
    (href.startsWith("#") && href.length > 1)
  );
}

export function isOwnPage(href: string): boolean {
  return href.startsWith("/") || href.startsWith("#");
}
