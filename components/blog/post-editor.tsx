"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Checklist } from "@/components/blog/checklist";
import { PostActions, type PostDialog } from "@/components/blog/post-actions";
import { ConflictDialog, PostDialogs } from "@/components/blog/post-dialogs";
import type { RichEditorHandle } from "@/components/blog/rich-editor";
import { SeoPanel } from "@/components/blog/seo-panel";
import { SettingsPanel, type Choice } from "@/components/blog/settings-panel";
import { cardClass, inputClass, labelClass, Notice, outlineButton } from "@/components/blog/ui";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { StatusBadge } from "@/components/saas/status-badge";
import {
  autosavePostAction,
  discardAutosaveAction,
  loadPostAction,
  previewLinkAction,
  savePostAction,
} from "@/lib/blog/actions";
import { headline, shortErrors } from "@/lib/blog/field-errors";
import { dateTime, zoneLabel } from "@/lib/blog/format";
import { readyToSend, samePost, seoOf } from "@/lib/blog/post-form";
import { offline, type Failure } from "@/lib/blog/result";
import { guideWarnings, plainText, tabOf, wordCount, type Guide } from "@/lib/blog/seo-hints";
import type { CheckResult, DocNode, MediaItem, Post, PostInput, SeoInput } from "@/lib/blog/types";
import { POST_IN_REVIEW, postBadge } from "@/lib/saas/status";

const RichEditor = dynamic(() => import("@/components/blog/rich-editor"), {
  ssr: false,
  loading: () => <p className="rounded-2xl border border-line bg-white p-6 text-sm text-ink-muted">Loading the editor…</p>,
});

const KEEP_AFTER_MS = 2_000;
const KEEP_AT_LEAST_EVERY_MS = 20_000;
const TABS = [
  { key: "content", label: "Content" },
  { key: "seo", label: "Search and sharing" },
  { key: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["key"];

/** The end of a control's id, where it differs from the field's name. */
const CONTROL_ID: Record<string, string> = {
  primaryCategoryId: "category",
  authorId: "author",
  featuredAlt: "alt",
  secondaryKeywords: "secondary",
};

export type EditorChoices = {
  categories: Choice[];
  authors: Choice[];
  tags: Choice[];
  guides: Guide[];
  site: string;
  canUpload: boolean;
};

/** A short pause in typing, but never longer than the maximum since the first unsaved edit. */
function nextKeep(waitingSince: number): { since: number; wait: number } {
  const now = Date.now();
  const since = waitingSince || now;
  return { since, wait: Math.min(KEEP_AFTER_MS, Math.max(0, since + KEEP_AT_LEAST_EVERY_MS - now)) };
}

/**
 * Going back in the browser can show this page as it was before the last save. Looks once for something
 * newer before anyone starts typing on old text.
 */
export function PostEditor({ initial, pictures, ...choices }: EditorChoices & { initial: Post; pictures: MediaItem[] }) {
  const [loaded, setLoaded] = useState({ post: initial, pictures });
  const { id } = initial;
  const opened = `${initial.version}-${initial.autosave?.savedAt ?? ""}`;
  const [first] = useState(opened);
  useEffect(() => {
    let current = true;
    void loadPostAction(id)
      .catch(offline)
      .then((result) => {
        if (current && result.ok && `${result.data.post.version}-${result.data.post.autosave?.savedAt ?? ""}` !== first) {
          setLoaded(result.data);
        }
      });
    return () => {
      current = false;
    };
  }, [id, first]);
  const { post } = loaded;
  return (
    <EditorScreen key={`${post.version}-${post.autosave?.savedAt ?? ""}`} initial={post} pictures={loaded.pictures} {...choices} />
  );
}

function EditorScreen({
  initial,
  pictures,
  categories,
  authors,
  tags,
  guides,
  site,
  canUpload,
}: EditorChoices & { initial: Post; pictures: MediaItem[] }) {
  const router = useRouter();
  const ids = useId();
  const unsaved =
    initial.actions.includes("save") && initial.autosave?.post && !samePost(initial.autosave.post, initial.post)
      ? { ...initial.autosave, post: initial.autosave.post }
      : null;
  const behind = unsaved !== null && unsaved.baseVersion !== initial.version;

  const [post, setPost] = useState(initial);
  const [form, setForm] = useState<PostInput>(unsaved && !behind ? unsaved.post : initial.post);
  const [dirty, setDirty] = useState(unsaved !== null && !behind);
  const [keptAt, setKeptAt] = useState<string | null>(unsaved && !behind ? unsaved.savedAt : null);
  const [recovered, setRecovered] = useState(unsaved !== null);
  const [mustChoose, setMustChoose] = useState(behind);
  const [check, setCheck] = useState<CheckResult>(initial.check);
  const [contentProblem, setContentProblem] = useState<string | null>(null);
  const [media, setMedia] = useState<ReadonlyMap<string, MediaItem>>(() => new Map(pictures.map((item) => [item.id, item])));
  const [tagNames, setTagNames] = useState<ReadonlyMap<string, string>>(() => new Map(tags.map((tag) => [tag.id, tag.label])));
  const [tab, setTab] = useState<Tab>("content");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<PostDialog | null>(null);
  const [conflict, setConflict] = useState<NonNullable<Failure["conflict"]> | null>(null);
  const [note, setNote] = useState("");
  const [significant, setSignificant] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);

  const editor = useRef<RichEditorHandle>(null);
  const latest = useRef(form);
  const version = useRef(initial.version);
  /** How many edits there were, and how many of them the server has. */
  const edits = useRef(0);
  const kept = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waitingSince = useRef(0);

  const canSave = post.actions.includes("save");
  const locked = !canSave || mustChoose;
  const errors = shortErrors(problem);
  const pictureOf = (id: string | null | undefined) => (id ? (media.get(id) ?? null) : null);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (edits.current > kept.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        // Leaving within the waiting time: keep the last words too.
        void autosavePostAction(initial.id, version.current, latest.current).catch(offline);
      }
    };
  }, [initial.id]);

  function stopTimer() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    waitingSince.current = 0;
  }

  function keepSoon() {
    const { since, wait } = nextKeep(waitingSince.current);
    waitingSince.current = since;
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => void keep(), wait);
  }

  function change(patch: Partial<PostInput>) {
    latest.current = { ...latest.current, ...patch };
    setForm(latest.current);
    edits.current += 1;
    setDirty(true);
    setMessage("");
    keepSoon();
  }

  const changeSeo = (patch: Partial<SeoInput>) => change({ seo: { ...seoOf(latest.current), ...patch } });

  /**
   * Stores the text for this person only, and has it checked. Readers see nothing of it.
   * @param ready leaves out unfinished questions, which a preview cannot show
   */
  async function keep(ready = false): Promise<Failure | null> {
    stopTimer();
    const sent = edits.current;
    const { saved, check: checked } = await autosavePostAction(
      initial.id,
      version.current,
      ready ? readyToSend(latest.current) : latest.current,
    ).catch(() => ({ saved: offline(), check: offline() }));
    if (checked.ok) {
      setCheck(checked.data);
      setContentProblem(null);
    } else if (checked.field === "content") {
      setContentProblem(checked.detail ?? null);
    }
    if (!saved.ok) {
      setProblem(saved);
      return saved;
    }
    kept.current = Math.max(kept.current, sent);
    setKeptAt(saved.data.savedAt);
    // A connection problem is over now. Messages about fields stay until the next save.
    setProblem((old) => (old && !old.field && !old.check && Object.keys(old.fieldErrors ?? {}).length === 0 ? null : old));
    return null;
  }

  function remember(items: MediaItem[]) {
    if (items.length > 0) {
      setMedia((old) => new Map([...old, ...items.map((item) => [item.id, item] as const)]));
    }
  }

  /**
   * Takes over what the server has.
   * @param replaceText false if there is newer text on the screen; that stays, as unsaved changes
   */
  function accept(next: Post, replaceText: boolean) {
    version.current = next.version;
    setPost(next);
    remember(next.media);
    setCheck(next.check);
    setContentProblem(null);
    setRecovered(false);
    setKeptAt(null);
    if (replaceText || !next.actions.includes("save")) {
      stopTimer();
      kept.current = edits.current;
      latest.current = next.post;
      setForm(next.post);
      setDirty(false);
      editor.current?.replace(next.post.content);
    } else {
      keepSoon();
    }
  }

  function fail(result: Failure) {
    setProblem(result);
    if (result.check) {
      setCheck(result.check);
      setChecklistOpen(true);
    }
    const field = (result.field ?? Object.keys(result.fieldErrors ?? {})[0])?.replace(/^post\./, "");
    if (field) {
      setTab(tabOf(field));
      if (field === "content") {
        setContentProblem(result.detail ?? null);
      }
    }
  }

  async function save(over?: number): Promise<Post | null> {
    stopTimer();
    setBusy("save");
    setProblem(null);
    setMessage("");
    const sent = edits.current;
    const result = await savePostAction(initial.id, {
      version: over ?? version.current,
      significantUpdate: significant,
      note: note.trim() || null,
      post: readyToSend(latest.current),
    }).catch(offline);
    setBusy(null);
    if (!result.ok) {
      // Saving did not work, so at least keep the text.
      await keep();
      if (result.conflict) {
        setConflict(result.conflict);
      } else {
        fail(result);
      }
      return null;
    }
    accept(result.data, edits.current === sent);
    setNote("");
    setSignificant(false);
    setConflict(null);
    setMessage(result.data.status === "PUBLISHED" ? "Updated. Readers see the new version." : "Saved.");
    return result.data;
  }

  /** Saves what is open, and opens the dialog only if nothing is missing. */
  async function prepare(next: "publish" | "schedule") {
    const current = dirty ? await save() : post;
    if (!current) {
      return;
    }
    if (current.check.missing.length > 0 || current.check.denylistHits.length > 0) {
      setCheck(current.check);
      setChecklistOpen(true);
      setMessage("");
      setProblem({ ok: false, detail: "It cannot go out yet. The checklist shows what is left." });
      document.getElementById("post-checklist")?.focus();
      return;
    }
    setDialog(next);
  }

  /** The tab opens at once, because browsers block tabs that open later. */
  async function preview() {
    const view = window.open("", "_blank");
    setBusy("preview");
    setProblem(null);
    const failed = dirty && !locked ? await keep(true) : null;
    const link = failed ?? (await previewLinkAction(initial.id).catch(offline));
    setBusy(null);
    if (!link.ok) {
      view?.close();
      setProblem(link);
    } else if (view) {
      view.opener = null;
      view.location.replace(link.data.url);
    } else {
      setProblem({ ok: false, detail: "Your browser blocked the preview tab. Allow pop-ups for this site, then try again." });
    }
  }

  async function discard() {
    stopTimer();
    const result = await discardAutosaveAction(initial.id).catch(offline);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    accept(post, true);
    setMustChoose(false);
    setMessage("Your unsaved changes are gone. This is the saved version.");
  }

  function goOnWithUnsaved(text: PostInput) {
    setMustChoose(false);
    setRecovered(false);
    change(text);
  }

  async function takeTheirs(): Promise<string | null> {
    stopTimer();
    const dropped = await discardAutosaveAction(initial.id).catch(offline);
    const result = dropped.ok ? await loadPostAction(initial.id).catch(offline) : dropped;
    if (!result.ok) {
      return headline(result);
    }
    accept(result.data.post, true);
    setConflict(null);
    setProblem(null);
    setMessage("This is the newer version.");
    return null;
  }

  async function saveMine(current: number): Promise<string | null> {
    version.current = current;
    return (await save(current)) ? null : "That did not go through. Try again.";
  }

  function openField(field: string) {
    const target = tabOf(field);
    setTab(target);
    // After the panel is on the screen.
    requestAnimationFrame(() => {
      if (field === "content") {
        editor.current?.focus();
        return;
      }
      const name = field.split(".").at(-1) ?? "";
      const control = document
        .getElementById(`${ids}-panel-${target}`)
        ?.querySelector<HTMLElement>(`[id$="-${CONTROL_ID[name] ?? name}"]`);
      (control ?? document.getElementById(`${ids}-tab-${target}`))?.focus();
    });
  }

  function onTabKey(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const next = TABS[(TABS.findIndex((item) => item.key === tab) + step + TABS.length) % TABS.length];
      setTab(next.key);
      document.getElementById(`${ids}-tab-${next.key}`)?.focus();
    }
  }

  return (
    <div
      className="space-y-5"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          if (!locked && busy === null && dialog === null && conflict === null) {
            void save();
          }
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <StatusBadge {...postBadge(post.status, post.deletedAt !== null)} />
        {post.reviewRequestedAt && post.status === "DRAFT" ? <StatusBadge {...POST_IN_REVIEW} /> : null}
        <span className="break-all">{post.path}</span>
        {post.status === "SCHEDULED" && post.scheduledAt ? (
          <span>
            Goes out {dateTime(post.scheduledAt, post.timeZone)}, {zoneLabel(post.timeZone)}
          </span>
        ) : null}
        {post.status === "PUBLISHED" && post.publishedAt ? <span>Published {dateTime(post.publishedAt, post.timeZone)}</span> : null}
      </div>

      {post.scheduleError ? (
        <ProblemAlert detail={`It did not go out at the planned time: ${post.scheduleError}. Fix it, then schedule it again.`} />
      ) : null}
      {mustChoose && unsaved ? (
        <Notice tone="warn">
          <p>
            You have unsaved changes from {dateTime(unsaved.savedAt, post.timeZone)}, but {post.updatedBy ?? "someone"} saved a newer
            version after that. Below is the newer version. Choose which one to go on with.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={outlineButton} onClick={() => goOnWithUnsaved(unsaved.post)}>
              Go on with my changes
            </button>
            <button type="button" className={outlineButton} onClick={() => void discard()}>
              Keep the newer version
            </button>
          </div>
        </Notice>
      ) : recovered && unsaved ? (
        <Notice>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>These are your unsaved changes from {dateTime(unsaved.savedAt, post.timeZone)}.</p>
            <button type="button" className={outlineButton} onClick={() => void discard()}>
              Go back to the saved version
            </button>
          </div>
        </Notice>
      ) : null}
      {canSave ? null : (
        <Notice>
          {post.deletedAt
            ? "This post is in the trash. Restore it to change it."
            : post.status === "ARCHIVED"
              ? "This post is archived. Restore it to change it."
              : "You can read this post. An editor can change it."}
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside
          aria-label="Save and publish"
          className="space-y-4 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
        >
          <div className={`space-y-3 p-4 ${cardClass}`}>
            <PostActions
              post={post}
              busy={busy}
              mustChoose={mustChoose}
              onSave={() => void save()}
              onPreview={() => void preview()}
              onPrepare={(next) => void prepare(next)}
              onDialog={setDialog}
            />
            <p role="status" className="text-sm text-ink-muted empty:hidden">
              {message ||
                (!dirty
                  ? ""
                  : keptAt
                    ? `Not saved yet. Your changes are kept for you (${dateTime(keptAt, post.timeZone)}).`
                    : "Not saved yet.")}
            </p>
            <ProblemAlert detail={headline(problem)} />
          </div>
          <Checklist
            check={check}
            extraWarnings={guideWarnings(form.seo?.focusKeyword, guides)}
            contentProblem={contentProblem}
            wordCount={wordCount(plainText(form.content))}
            open={checklistOpen}
            onToggle={() => setChecklistOpen((value) => !value)}
            onOpen={openField}
          />
        </aside>

        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
          <div role="tablist" aria-label="Parts of the post" className="flex flex-wrap gap-1 border-b border-line" onKeyDown={onTabKey}>
            {TABS.map((item) => {
              const left = check.missing.filter((issue) => tabOf(issue.field) === item.key).length;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  id={`${ids}-tab-${item.key}`}
                  aria-selected={tab === item.key}
                  aria-controls={`${ids}-panel-${item.key}`}
                  tabIndex={tab === item.key ? 0 : -1}
                  onClick={() => setTab(item.key)}
                  className={`-mb-px min-h-11 border-b-2 px-4 text-sm font-medium ${tab === item.key ? "border-brand-deep text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}
                >
                  {item.label}
                  {left > 0 ? <span className="ml-2 text-xs text-red-800">{left} left</span> : null}
                </button>
              );
            })}
          </div>
          <div
            role="tabpanel"
            id={`${ids}-panel-content`}
            aria-labelledby={`${ids}-tab-content`}
            hidden={tab !== "content"}
            className="space-y-4"
          >
            <div>
              <label htmlFor={`${ids}-title`} className={labelClass}>
                Title
              </label>
              <input
                id={`${ids}-title`}
                value={form.title ?? ""}
                disabled={locked}
                maxLength={200}
                onChange={(event) => change({ title: event.target.value })}
                className={`${inputClass} !text-xl font-semibold`}
              />
              {errors.title ? <p className="mt-1 text-sm text-red-800">{errors.title}</p> : null}
            </div>
            <RichEditor
              handle={editor}
              initial={form.content}
              media={media}
              editable={!locked}
              canUpload={canUpload}
              suggestedLinks={post.suggestedLinks}
              onChange={(content: DocNode) => change({ content })}
              onMedia={remember}
            />
          </div>
          <div role="tabpanel" id={`${ids}-panel-seo`} aria-labelledby={`${ids}-tab-seo`} hidden={tab !== "seo"}>
            <SeoPanel
              key={`seo-${post.version}-${mustChoose}`}
              post={form}
              path={`/blog/${form.slug ?? ""}`}
              site={site}
              featured={pictureOf(form.featuredMediaId)}
              share={pictureOf(form.seo?.ogMediaId)}
              canUpload={canUpload}
              disabled={locked}
              errors={errors}
              onChange={changeSeo}
              onMedia={remember}
            />
          </div>
          <div role="tabpanel" id={`${ids}-panel-settings`} aria-labelledby={`${ids}-tab-settings`} hidden={tab !== "settings"}>
            <SettingsPanel
              postId={post.id}
              post={form}
              status={post.status}
              categories={categories}
              authors={authors}
              tagNames={tagNames}
              featured={pictureOf(form.featuredMediaId)}
              canUpload={canUpload}
              disabled={locked}
              errors={errors}
              note={note}
              significant={significant}
              onNote={setNote}
              onSignificant={setSignificant}
              onChange={change}
              onMedia={remember}
              onTag={(tag) => setTagNames((old) => new Map([...old, [tag.id, tag.label]]))}
            />
          </div>
        </div>
      </div>

      {conflict ? (
        <ConflictDialog
          conflict={conflict}
          timeZone={post.timeZone}
          onClose={() => setConflict(null)}
          onTheirs={takeTheirs}
          onMine={() => saveMine(conflict.currentVersion)}
        />
      ) : null}
      {dialog ? (
        <PostDialogs
          dialog={dialog}
          post={post}
          beforeReview={async () => !dirty || (await save()) !== null}
          onClose={() => setDialog(null)}
          onDone={(next, text) => {
            setDialog(null);
            setProblem(null);
            accept(next, !dirty);
            setMessage(text);
            router.refresh();
          }}
          onDeleted={() => {
            stopTimer();
            kept.current = edits.current;
            router.push("/dashboard/blog");
          }}
        />
      ) : null}
    </div>
  );
}
