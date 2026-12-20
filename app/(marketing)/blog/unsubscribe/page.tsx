import type { Metadata } from "next";
import { StopEmails } from "@/components/blog/stop-emails";
import { blogOpen, requireOpen } from "@/lib/blog/public";
import { commentCopy } from "@/lib/content/blog";

/** The key comes after # in the link from an email, so it never reaches a server log or another site. */
export const metadata: Metadata = {
  title: commentCopy.stopTitle,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function StopCommentEmailsPage() {
  requireOpen(blogOpen);
  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{commentCopy.stopTitle}</h1>
      <StopEmails />
    </main>
  );
}
