import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PostArticle } from "@/components/blog/post-article";
import { outlineButton } from "@/components/blog/ui";
import { parseProblem } from "@/lib/api/problem";
import { STATUS_LABEL } from "@/lib/blog/format";
import { fetchPreview, PREVIEW_COOKIE } from "@/lib/blog/preview";
import type { Preview } from "@/lib/blog/types";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function BlogPreviewPage() {
  const token = (await cookies()).get(PREVIEW_COOKIE)?.value ?? "";
  const response = await fetchPreview(token);
  if (response.status === 404) {
    notFound();
  }
  if (!response.ok) {
    const ended = response.status === 401;
    const detail = response.status === 422 ? parseProblem(await response.json().catch(() => null))?.detail : null;
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-ink">{ended ? "This preview has ended" : "This preview cannot be shown"}</h1>
        <p className="mt-3 text-ink-muted">
          {ended ? "Preview links work for 60 minutes. Open a new one from the post." : (detail ?? "Try again in a moment.")}
        </p>
      </main>
    );
  }
  const preview = (await response.json()) as Preview;
  return (
    <main>
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-3">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 text-sm text-ink">
          <p>
            <strong>Preview.</strong> {STATUS_LABEL[preview.status]}
            {preview.unsavedChanges ? ", with changes that are not saved yet" : ""}. Only people with this link can see it.
          </p>
          <form action="/api/blog/preview/exit" method="post">
            <button type="submit" className={outlineButton}>
              Close preview
            </button>
          </form>
        </div>
      </div>
      <PostArticle post={preview.post} />
    </main>
  );
}
