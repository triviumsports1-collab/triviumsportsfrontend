import type { ReactNode } from "react";
import { IntakeSection } from "@/components/forms/intake-section";
import {
  Card,
  CtaBand,
  Disclaimer,
  FaqBlock,
  PageHero,
  PrimaryLink,
  SecondaryLink,
  Section,
} from "@/components/marketing/page-shell";
import { AudienceGuides } from "@/components/marketing/audience-guides";
import { RelatedLinks } from "@/components/marketing/related-links";
import { PageSeo } from "@/components/seo/page-seo";
import type { LandingContent, LandingSection } from "@/lib/content/phase1-landings";
import { faqJsonLd, serviceJsonLd } from "@/lib/schema";
import { isLive, pages, type MarketingRoute } from "@/lib/seo";

type ServiceSpec = Parameters<typeof serviceJsonLd>[0];

const audienceFor = { coach: "Coaches", club: "Clubs", player: "Players" } as const;

/**
 * Renderer for the SEO strategy's Phase 1 landing pages and Phase 3 role/state pages. Server Component only:
 * the whole page and its FAQ are in the first HTML response.
 *
 * Review aids (draft banner, "draft copy" markers, the publish checklist) render only
 * while the page is a draft, which in production means never: drafts 404 unless
 * TRIVIUM_DRAFT_PREVIEW=1 is set locally.
 */
export function LandingPage({
  page,
  content,
  service,
  schemaExtras = [],
  related,
  afterSections,
}: {
  page: MarketingRoute;
  content: LandingContent;
  /** Service node (Phase 1 and state pages). Role pages use an Occupation node instead. */
  service?: Omit<ServiceSpec, "page">;
  schemaExtras?: unknown[];
  /** Related-links candidates (overrides the default map). */
  related?: readonly MarketingRoute[];
  /** Server-rendered block placed after the content sections (e.g. live roles on state pages). */
  afterSections?: ReactNode;
}) {
  const draft = !isLive(page);
  const seo = pages[page];
  return (
    <main>
      <PageSeo
        page={page}
        crumbs={[...content.crumbs]}
        extras={[
          ...(service ? [serviceJsonLd({ page, ...service })] : []),
          ...schemaExtras,
          faqJsonLd(content.faqs, seo.path),
        ]}
      />
      {draft ? <DraftBanner items={content.beforePublishing} /> : null}
      <PageHero
        crumbs={[...content.crumbs]}
        kicker={content.kicker}
        title={content.title}
        lede={content.lede}
        image={content.heroImage}
        imageAlt={content.heroAlt}
        actions={
          <>
            <PrimaryLink href={content.primaryCta.href}>{content.primaryCta.label}</PrimaryLink>
            {content.secondaryCta ? (
              <SecondaryLink href={content.secondaryCta.href}>{content.secondaryCta.label}</SecondaryLink>
            ) : null}
          </>
        }
      />

      {content.sections.map((section, index) => (
        <Section key={section.heading} tone={index % 2 === 0 ? "default" : "elevated"}>
          <LandingSectionBody section={section} showReview={draft} />
        </Section>
      ))}

      {afterSections}

      {content.proof?.length ? (
        <Section tone="elevated">
          <ul className="grid gap-6 md:grid-cols-2">
            {content.proof.map((item) => (
              <li key={item.quote}>
                <blockquote className="h-full rounded-3xl border border-line bg-canvas-elevated p-6">
                  <p className="text-lg leading-8 text-ink">“{item.quote}”</p>
                  <footer className="mt-4 text-sm font-semibold text-ink-muted">{item.attribution}</footer>
                </blockquote>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section tone={content.sections.length % 2 === 0 ? "default" : "elevated"}>
        <h2 className="text-3xl font-semibold tracking-tight">{content.faqHeading}</h2>
        <div className="mt-8 max-w-3xl">
          <FaqBlock items={content.faqs} />
        </div>
      </Section>

      <Section id={content.intake.anchor}>
        <IntakeSection lockedPath={content.intake.path} />
        <div className="mt-10">
          <Disclaimer>{content.disclaimer}</Disclaimer>
        </div>
      </Section>

      <CtaBand
        title={content.cta.title}
        lede={content.cta.lede}
        href={`#${content.intake.anchor}`}
        label={content.cta.label}
      />
      <AudienceGuides audience={audienceFor[content.intake.path]} />
      <RelatedLinks page={page} candidates={related} />
    </main>
  );
}

function ReviewTag({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="mb-3 inline-flex rounded-full border border-amber-500 bg-amber-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-900">
      Draft copy — needs sign-off
    </p>
  );
}

function LandingSectionBody({ section, showReview }: { section: LandingSection; showReview: boolean }) {
  const review = showReview && Boolean(section.review);
  return (
    <>
      <ReviewTag show={review} />
      <h2 className="max-w-3xl text-3xl font-semibold tracking-tight">{section.heading}</h2>
      {section.kind === "prose" || section.kind === "link"
        ? section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-4 max-w-3xl text-base leading-7 text-ink-muted">
              {paragraph}
            </p>
          ))
        : null}
      {section.kind === "link" ? (
        <p className="mt-6">
          <a
            href={section.href}
            className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4 hover:decoration-ink"
          >
            {section.label} →
          </a>
        </p>
      ) : null}
      {(section.kind === "list" || section.kind === "cards") && section.lede ? (
        <p className="mt-4 max-w-3xl text-base leading-7 text-ink-muted">{section.lede}</p>
      ) : null}
      {section.kind === "list" ? (
        <ul className="mt-8 grid max-w-4xl gap-3 sm:grid-cols-2">
          {section.items.map((item) => (
            <li key={item} className="flex gap-3 rounded-2xl border border-line bg-canvas-elevated p-5 text-base leading-7 text-ink">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {section.kind === "cards" ? (
        <ul className={`mt-8 grid gap-6 ${section.items.length > 2 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-2"}`}>
          {section.items.map((item) => (
            <li key={item.title}>
              <Card title={item.title}>
                <p>{item.body}</p>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function DraftBanner({ items }: { items: readonly string[] }) {
  return (
    <aside className="border-b border-amber-400 bg-amber-50 text-amber-950" aria-label="Draft status">
      <div className="mx-auto max-w-6xl px-4 py-4 text-sm leading-6 sm:px-6">
        <p className="font-semibold">Draft preview — not published, returns 404 in production.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
