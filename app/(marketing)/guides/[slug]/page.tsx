import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GuideLayout } from "@/components/marketing/guide-layout";
import { guideBySlug, guides } from "@/lib/content/guides";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy Phase 2 guides (P2.2–P2.5, P2.7). Each guide is a draft until its
// pages.<key>.status in lib/seo.ts is "live". Only renderable guides are prerendered;
// any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return guides.filter((guide) => isRenderable(guide.key)).map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) {
    return { title: { absolute: "Page not found | Trivium Sports" }, robots: { index: false, follow: false } };
  }
  return pageMetadata(guide.key);
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide || !isRenderable(guide.key)) {
    notFound();
  }
  return <GuideLayout guide={guide} />;
}
