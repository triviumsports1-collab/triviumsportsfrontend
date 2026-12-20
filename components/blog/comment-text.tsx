import { linkParts } from "@/lib/blog/comment-links";

/** A reader's plain text. React escapes every part; only web addresses become links, marked as reader-written. */
export function CommentText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-line break-words text-base leading-7 text-ink">
      {linkParts(text).map((part, index) =>
        part.href ? (
          <a key={index} href={part.href} rel="ugc nofollow noopener" className="font-medium underline underline-offset-4">
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </p>
  );
}
