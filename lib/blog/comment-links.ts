/** Plain comment text cut into words and links. Nothing here is ever treated as HTML. */
export type TextPart = { text: string; href?: string };

/** The same rule the API counts links with (CommentText.java): http(s):// or www. */
const LINK = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
/** Marks that usually end a sentence rather than an address. */
const TRAILING = /[.,;:!?)\]}]+$/;
export const MAX_LINKS = 2;

export function linkParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const start = match.index ?? 0;
    const raw = match[0];
    const shown = raw.replace(TRAILING, "");
    const href = safeHref(shown);
    if (!href) {
      continue;
    }
    if (start > last) {
      parts.push({ text: text.slice(last, start) });
    }
    parts.push({ text: shown, href });
    last = start + shown.length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last) });
  }
  return mergeText(parts);
}

export function countLinks(text: string): number {
  return [...text.matchAll(LINK)].length;
}

/** Only web addresses, so `javascript:` and the like can never become a link. */
function safeHref(shown: string): string | null {
  try {
    const url = new URL(/^www\./i.test(shown) ? `https://${shown}` : shown);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function mergeText(parts: TextPart[]): TextPart[] {
  const merged: TextPart[] = [];
  for (const part of parts) {
    const previous = merged.at(-1);
    if (previous && !previous.href && !part.href) {
      previous.text += part.text;
    } else {
      merged.push({ ...part });
    }
  }
  return merged;
}
