import type { ReviewEvent } from "@/lib/api/types";
import { categoryLabel, entryChanges, splitRounds, type ReviewRound } from "@/lib/saas/review-thread";
import { formatInZone } from "@/lib/saas/time-format";

type Viewer = "CLUB" | "COACH" | "OPS";

function author(event: ReviewEvent, viewer: Viewer): string {
  if (event.kind === "REPLY" && event.side === "TRIVIUM") return "Trivium took the question back";
  if (event.kind === "REPLY" && event.side === "CLUB") return viewer === "CLUB" ? "Your club's answer" : "The club's answer";
  if (event.kind === "QUERY" && event.side === "CLUB") {
    if (viewer === "COACH") return "Your club asked you";
    return viewer === "CLUB" ? "Your club asked the coach" : "The club asked the coach";
  }
  if (event.side === viewer) return "Your answer";
  if (event.side === "COACH") return "Coach's answer";
  return "Trivium asked the club";
}

function Message({ event, viewer }: { event: ReviewEvent; viewer: Viewer }) {
  const category = categoryLabel(event.category);
  return (
    <div className="rounded-xl border border-line bg-canvas p-3 text-sm">
      <p className="font-medium">
        {author(event, viewer)}
        {category ? <span className="font-normal text-ink-muted"> · {category}</span> : null}
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words">{event.message}</p>
      <p className="mt-1 text-ink-muted">{formatInZone(event.createdAt, event.timeZone ?? "America/New_York")}</p>
    </div>
  );
}

function Round({ item, viewer }: { item: ReviewRound; viewer: Viewer }) {
  // Trivium taking its question back changes nothing on the entry.
  const answered = item.query && item.reply && item.reply.side !== "TRIVIUM";
  const changes = item.query && item.reply && answered ? entryChanges(item.query, item.reply) : [];
  return (
    <div className="grid gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {item.query ? <Message event={item.query} viewer={viewer} /> : null}
        {item.reply ? (
          <Message event={item.reply} viewer={viewer} />
        ) : (
          <p className="rounded-xl border border-dashed border-line p-3 text-sm text-ink-muted">No answer yet</p>
        )}
      </div>
      {answered ? (
        changes.length > 0 ? (
          <dl className="grid gap-1 text-sm">
            {changes.map((change) => (
              <div key={change.label} className="flex flex-wrap gap-x-2">
                <dt className="font-medium">{change.label} changed:</dt>
                <dd className="min-w-0 break-words">
                  <span className="sr-only">from </span>
                  <s className="text-ink-muted">{change.before}</s>
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only"> to </span>
                  <strong className="font-semibold">{change.after}</strong>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-ink-muted">Nothing on the entry was changed.</p>
        )
      ) : null}
    </div>
  );
}

/**
 * Questions and answers on an entry: the latest side by side, earlier rounds folded away. A question from Trivium
 * stays in view above what the club asked the coach about it.
 */
export function ReviewThread({ thread, viewer }: { thread: ReviewEvent[] | null | undefined; viewer: Viewer }) {
  const { current, earlier } = splitRounds(thread);
  if (current.length === 0) return null;
  return (
    <div className="grid w-full gap-2">
      {current.map((item) => (
        <Round key={item.round} item={item} viewer={viewer} />
      ))}
      {earlier.length > 0 ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">Earlier questions ({earlier.length})</summary>
          <div className="grid gap-4 pt-2">
            {earlier.map((item) => (
              <Round key={item.round} item={item} viewer={viewer} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
