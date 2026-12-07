import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LandingPage } from "@/components/marketing/landing-page";
import { Section } from "@/components/marketing/page-shell";
import { PublishedRolesPreview } from "@/components/marketing/published-roles-preview";
import { stateBySlug, statePages } from "@/lib/content/programmatic";
import { listPublishedJobs } from "@/lib/jobs/public";
import { isRenderable, pageMetadata } from "@/lib/seo";
import { jobsBoardPublic } from "@/lib/site";

// SEO strategy Phase 3 state template (P3.5–P3.12). Only states listed in
// lib/content/programmatic.ts statePages exist (today: Arizona, as a draft). Any other
// state slug is a 404; drafts 404 until they pass the publish gate.
export const dynamicParams = false;
// Live roles for the state refresh every 5 minutes once the /jobs board is public.
export const revalidate = 300;

export function generateStaticParams() {
  return statePages.filter((state) => isRenderable(state.key)).map((state) => ({ state: state.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state: slug } = await params;
  const state = stateBySlug(slug);
  if (!state) {
    return { title: { absolute: "Page not found | Trivium Sports" }, robots: { index: false, follow: false } };
  }
  return pageMetadata(state.key);
}

export default async function StatePage({ params }: { params: Promise<{ state: string }> }) {
  const { state: slug } = await params;
  const state = stateBySlug(slug);
  if (!state || !isRenderable(state.key)) {
    notFound();
  }
  // The strategy's strongest uniqueness signal: real published roles in this state.
  // Only fetched once the board is public; never shown as invented listings.
  const liveRoles = jobsBoardPublic
    ? (await listPublishedJobs({ state: state.code, size: 6 })).content
    : null;

  return (
    <LandingPage
      page={state.key}
      content={state.content}
      service={{
        serviceType: "Tennis coach placement",
        audience: { type: "PeopleAudience", audienceType: `Tennis coaches and clubs in ${state.name}` },
        areaServed: { "@type": "State", name: state.name },
      }}
      related={["jobs", "roleClubPro", "roleHighPerformance", "hireInternational", "seasonalRecruiting", "clubs"]}
      afterSections={
        <>
          {state.observation ? (
            <Section>
              <figure className="max-w-3xl rounded-3xl border border-line bg-canvas-elevated p-6">
                <figcaption className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-deep">
                  Trivium in {state.name}
                </figcaption>
                <p className="mt-3 text-base leading-7 text-ink">{state.observation}</p>
              </figure>
            </Section>
          ) : null}
          {liveRoles ? (
            <Section tone="elevated">
              <PublishedRolesPreview jobs={liveRoles} />
            </Section>
          ) : null}
        </>
      }
    />
  );
}
