"use client";

import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/blog/confirm-dialog";
import type { PostDialog } from "@/components/blog/post-actions";
import { Field, inputClass, labelClass, outlineButton, primaryButton } from "@/components/blog/ui";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import {
  archivePostAction,
  changePostAction,
  deletePostAction,
  findPostsAction,
  requestReviewAction,
  restorePostAction,
  schedulePostAction,
} from "@/lib/blog/actions";
import { dateTime, localNow, zoneLabel } from "@/lib/blog/format";
import { offline, type Failure, type Result } from "@/lib/blog/result";
import type { Post } from "@/lib/blog/types";

type Props = {
  post: Post;
  onDone: (post: Post, message: string) => void;
  onClose: () => void;
};

/** The questions asked before something happens to a post. */
export function PostDialogs({
  dialog,
  beforeReview,
  onDeleted,
  ...props
}: Props & {
  dialog: PostDialog;
  /** Saves open changes. False if that did not work. */
  beforeReview: () => Promise<boolean>;
  onDeleted: () => void;
}) {
  const { post, onDone, onClose } = props;
  const scheduled = post.status === "SCHEDULED";
  switch (dialog) {
    case "schedule":
      return <ScheduleDialog {...props} />;
    case "archive":
      return <ArchiveDialog {...props} />;
    case "publish":
      return (
        <ConfirmDialog
          eyebrow="Post"
          title="Publish this post?"
          confirm="Publish"
          action={() => changePostAction(post.id, "publish", post.version)}
          onDone={(next) => onDone(next, "Published.")}
          onClose={onClose}
        >
          <p>It goes on the blog right away.</p>
        </ConfirmDialog>
      );
    case "unpublish":
      return (
        <ConfirmDialog
          eyebrow="Post"
          title={scheduled ? "Cancel the schedule?" : "Unpublish this post?"}
          confirm={scheduled ? "Cancel schedule" : "Unpublish"}
          action={() => changePostAction(post.id, "unpublish", post.version)}
          onDone={(next) => onDone(next, "It is a draft again.")}
          onClose={onClose}
        >
          <p>{scheduled ? "It becomes a draft and does not go out." : "It leaves the blog and becomes a draft."}</p>
        </ConfirmDialog>
      );
    case "restore":
      return (
        <ConfirmDialog
          eyebrow="Post"
          title="Restore this post?"
          confirm="Restore"
          action={() => restorePostAction(post.id)}
          onDone={(next) => onDone(next, "Restored as a draft.")}
          onClose={onClose}
        >
          <p>It comes back as a draft. Readers do not see it until you publish it.</p>
        </ConfirmDialog>
      );
    case "review":
      return (
        <ConfirmDialog
          eyebrow="Post"
          title={post.reviewRequestedAt ? "Withdraw from review?" : "Ask for a review?"}
          confirm={post.reviewRequestedAt ? "Withdraw" : "Send to review"}
          action={async (): Promise<Result<Post>> =>
            (await beforeReview())
              ? requestReviewAction(post.id, !post.reviewRequestedAt)
              : { ok: false, detail: "Your changes could not be saved. Close this and look at the message." }
          }
          onDone={(next) => onDone(next, next.reviewRequestedAt ? "Editors now see it under In review." : "Withdrawn.")}
          onClose={onClose}
        >
          <p>{post.reviewRequestedAt ? "Editors no longer see it as ready." : "An editor reads it and publishes it."}</p>
        </ConfirmDialog>
      );
    case "delete":
      return (
        <ConfirmDialog
          eyebrow="Post"
          title="Delete this post?"
          confirm="Delete"
          action={() => deletePostAction(post.id, post.version)}
          onDone={onDeleted}
          onClose={onClose}
        >
          <p>It goes to the trash, where you can restore it for 30 days. If it is public, it leaves the blog at once.</p>
        </ConfirmDialog>
      );
  }
}

function ScheduleDialog({ post, onDone, onClose }: Props) {
  const id = useId();
  const zone = zoneLabel(post.timeZone);
  const [earliest] = useState(() => localNow(post.timeZone, new Date()));
  const [when, setWhen] = useState(() => post.scheduledLocal?.slice(0, 16) ?? localNow(post.timeZone, new Date(), 24 * 60));
  return (
    <ConfirmDialog
      eyebrow="Post"
      title={post.status === "SCHEDULED" ? "Change the time" : "Schedule this post"}
      confirm="Save the time"
      ready={when !== ""}
      action={() => schedulePostAction(post.id, post.version, when)}
      onDone={(next) => onDone(next, "Scheduled.")}
      onClose={onClose}
    >
      <Field id={id} label={`Date and time (${zone})`} hint={`It is now ${earliest.slice(11)} in ${zone}.`}>
        <input
          id={id}
          type="datetime-local"
          value={when}
          min={earliest}
          required
          aria-describedby={`${id}-note`}
          onChange={(event) => setWhen(event.target.value)}
          className={inputClass}
        />
      </Field>
      <p>The post goes out by itself at this time, after the checklist is checked once more.</p>
    </ConfirmDialog>
  );
}

function ArchiveDialog({ post, onDone, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ id: string; title: string }[] | null>(null);
  const [target, setTarget] = useState("");

  async function search() {
    const result = await findPostsAction(query.trim()).catch(offline);
    setFound(result.ok ? result.data.content.filter((item) => item.id !== post.id) : []);
  }

  return (
    <ConfirmDialog
      eyebrow="Post"
      title="Archive this post?"
      confirm="Archive"
      action={() => archivePostAction(post.id, post.version, target || null)}
      onDone={(next) => onDone(next, "Archived.")}
      onClose={onClose}
    >
      <p>It leaves the blog. You can send its readers to another post. Otherwise its address says the post is gone.</p>
      <div className="flex items-end gap-2">
        <label className={`${labelClass} flex-1`}>
          Find another post (optional)
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void search();
              }
            }}
            className={inputClass}
          />
        </label>
        <button type="button" className={outlineButton} onClick={() => void search()}>
          Find
        </button>
      </div>
      {found ? (
        <label className={labelClass}>
          Send readers to
          <select value={target} onChange={(event) => setTarget(event.target.value)} className={inputClass}>
            <option value="">{found.length === 0 ? "No published posts found" : "Nowhere"}</option>
            {found.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </ConfirmDialog>
  );
}

/** Two people worked on the same post. Nothing is lost either way: every saved version stays in the list. */
export function ConflictDialog({
  conflict,
  timeZone,
  onMine,
  onTheirs,
  onClose,
}: {
  conflict: NonNullable<Failure["conflict"]>;
  timeZone: string;
  /** Both answer with a message if it did not work. */
  onMine: () => Promise<string | null>;
  onTheirs: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>) {
    setPending(true);
    setProblem(null);
    setProblem(await action());
    setPending(false);
  }

  return (
    <Modal eyebrow="Post" title="Someone else saved this post" onClose={onClose}>
      <p className="mt-3 text-sm leading-6 text-ink-muted">
        {conflict.changedBy ?? "Someone"} saved a newer version
        {conflict.changedAt ? ` on ${dateTime(conflict.changedAt, timeZone)}` : ""} while you were writing. Choose which one to go on
        with. If you save yours, theirs stays in the list of versions.
      </p>
      <div className="mt-3">
        <ProblemAlert detail={problem} />
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <button type="button" disabled={pending} className={primaryButton} onClick={() => void run(onMine)}>
          Save my version
        </button>
        <button type="button" disabled={pending} className={`${outlineButton} !whitespace-normal`} onClick={() => void run(onTheirs)}>
          Use their version and drop my changes
        </button>
        <button type="button" autoFocus className={outlineButton} onClick={onClose}>
          Decide later
        </button>
      </div>
    </Modal>
  );
}
