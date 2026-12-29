import Image from "next/image";
import { HiringHelpForm } from "@/components/forms/hiring-help-form";
import { CtaBand, Disclaimer, PageHero } from "@/components/marketing/page-shell";
import { linkLabel, RelatedLinks } from "@/components/marketing/related-links";
import { PageSeo } from "@/components/seo/page-seo";
import type { GuideBlock, GuideContent, TeamMember } from "@/lib/content/guides";
import { aboutPeopleNodes, articleJsonLd, personRef } from "@/lib/schema";
import { isLive, pages, type MarketingRoute } from "@/lib/seo";
import { routes } from "@/lib/site";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * GuideLayout (SEO strategy task 11): breadcrumb, byline with author box and
 * "Reviewed by", table of contents, body, sources, related links, CTA.
 *
 * Server Component only. Review aids render only while the guide is a draft
 * (production: never, drafts 404). The byline renders only when the named people
 * have approved it (`bylineApproved`); until then no real person is credited, on
 * the page or in structured data.
 */
export function GuideLayout({ guide }: { guide: GuideContent }) {
  const seo = pages[guide.key];
  const draft = !isLive(guide.key);
  const byline = guide.bylineApproved;
  const credited: string[] = [guide.author.name, ...(guide.reviewer ? [guide.reviewer.name] : [])];
  // Person nodes for the credited author/reviewer, so Article.author resolves on this page.
  const approvedPeople = byline ? aboutPeopleNodes().filter((node) => credited.includes(String(node.name))) : [];
  return (
    <main>
      <PageSeo
        page={guide.key}
        crumbs={[
          { name: "Guides", href: routes.guides },
          { name: guide.title, href: seo.path },
        ]}
        reviewedBy={byline && guide.reviewer ? personRef(guide.reviewer.name) : undefined}
        extras={[
          articleJsonLd({
            page: guide.key,
            headline: guide.title,
            authorName: byline ? guide.author.name : undefined,
            datePublished: guide.datePublished,
          }),
          ...approvedPeople,
        ]}
      />
      {draft ? <DraftBanner guide={guide} /> : null}
      <PageHero
        crumbs={[
          { name: "Guides", href: routes.guides },
          { name: guide.title, href: seo.path },
        ]}
        kicker={guide.audience}
        title={guide.title}
        lede={guide.lede}
      />

      <div className="border-t border-line bg-canvas-elevated">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[15rem_1fr] lg:gap-14 lg:py-20">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <Byline guide={guide} approved={byline} updated={seo.updated} />
            <nav aria-label="On this page" className="mt-8 border-t border-line pt-6">
              <p className="text-sm font-semibold text-ink">On this page</p>
              <ol className="mt-3 space-y-1 text-sm text-ink-muted">
                {guide.sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className="inline-flex min-h-9 items-center hover:text-ink">
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="min-w-0 max-w-3xl">
            {guide.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-line py-8 first:pt-0 last:border-0">
                <h2 className="text-2xl font-semibold tracking-tight text-ink">{section.heading}</h2>
                {section.blocks.map((block, index) => (
                  <Block key={index} block={block} />
                ))}
              </section>
            ))}

            {guide.sources.length > 0 ? (
              <section aria-labelledby="sources" className="mt-6 rounded-2xl border border-line bg-canvas p-6">
                <h2 id="sources" className="text-lg font-semibold text-ink">
                  Sources
                </h2>
                <ul className="mt-3 space-y-1 text-sm">
                  {guide.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        rel="noopener"
                        className="inline-flex min-h-9 items-center text-ink underline decoration-brand underline-offset-4 hover:decoration-ink"
                      >
                        {source.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {guide.disclaimer ? (
              <div className="mt-8">
                <Disclaimer>{guide.disclaimer}</Disclaimer>
              </div>
            ) : null}
          </article>
        </div>
      </div>

      <div data-guide-cta={guide.slug}>
        <CtaBand title={guide.cta.title} lede={guide.cta.lede} href={guide.cta.href} label={guide.cta.label} />
      </div>
      <RelatedLinks page={guide.key} candidates={guide.related} />
    </main>
  );
}

function Byline({ guide, approved, updated }: { guide: GuideContent; approved: boolean; updated: string }) {
  const updatedText = `Updated ${dateFormat.format(new Date(updated))}`;
  if (!approved) {
    // No person is credited until they approve. Production shows only the date.
    return <p className="text-sm text-ink-muted">{updatedText}</p>;
  }
  return (
    <div>
      <AuthorCard person={guide.author} />
      {guide.reviewer ? (
        <p className="mt-3 text-sm text-ink-muted">
          Reviewed by{" "}
          <a href={`${routes.about}#team`} className="font-medium text-ink underline decoration-brand underline-offset-4">
            {guide.reviewer.name}
          </a>
        </p>
      ) : null}
      <p className="mt-1 text-sm text-ink-muted">{updatedText}</p>
    </div>
  );
}

function AuthorCard({ person }: { person: TeamMember }) {
  return (
    <a href={`${routes.about}#team`} className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:border-brand">
      <Image src={person.photo} alt={person.name} width={56} height={56} className="h-14 w-14 rounded-full object-cover" />
      <span>
        <span className="block text-sm font-semibold text-ink">{person.name}</span>
        <span className="block text-xs leading-5 text-ink-muted">{person.role}</span>
      </span>
    </a>
  );
}

function Block({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case "p":
      return <p className="mt-4 text-base leading-7 text-ink-muted">{block.text}</p>;
    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag className={`mt-4 space-y-2 pl-5 text-base leading-7 text-ink-muted ${block.ordered ? "list-decimal" : "list-disc"}`}>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ListTag>
      );
    }
    case "table":
      return (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <caption className="px-4 pt-4 text-left text-xs text-ink-muted">{block.caption}</caption>
            <thead>
              <tr className="border-b border-line">
                {block.head.map((cell) => (
                  <th key={cell} scope="col" className="px-4 py-3 font-semibold text-ink">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]} className="border-b border-line last:border-0 align-top">
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th key={index} scope="row" className="px-4 py-3 font-semibold text-ink">
                        {cell}
                      </th>
                    ) : (
                      <td key={index} className="px-4 py-3 leading-6 text-ink-muted">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "template":
      return (
        <figure className="mt-6">
          <figcaption className="text-sm font-semibold text-ink">{block.label}</figcaption>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-2xl border border-line bg-canvas p-5 font-mono text-sm leading-6 text-ink">
            {block.text}
          </pre>
        </figure>
      );
    case "questions":
      return (
        <ol start={block.start} className="mt-5 divide-y divide-line rounded-2xl border border-line">
          {block.items.map(({ question, listenFor }, index) => (
            <li key={question} className="px-4 py-4">
              <p className="font-semibold leading-7 text-ink">
                {block.start + index}. {question}
              </p>
              <p className="mt-1 text-base leading-7 text-ink-muted">
                <span className="font-medium text-ink">Listen for:</span> {listenFor}
              </p>
            </li>
          ))}
        </ol>
      );
    case "downloads":
      return (
        <ul className="mt-5 divide-y divide-line rounded-2xl border border-line">
          {block.files.map(({ file, label, detail }) => (
            <li key={file} className="px-4 py-3">
              <a href={`/downloads/${file}`} download className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink">
                <span className="underline decoration-brand decoration-2 underline-offset-4">{label}</span>
                <span className="font-normal text-ink-muted">(Word)</span>
              </a>
              <p className="text-sm leading-6 text-ink-muted">{detail}</p>
            </li>
          ))}
        </ul>
      );
    case "hiringHelp":
      return (
        <div className="mt-8 rounded-2xl border border-line bg-canvas p-5 sm:p-6">
          <h3 className="text-lg font-semibold text-ink">{block.heading}</h3>
          <p className="mb-5 mt-2 text-base leading-7 text-ink-muted">{block.text}</p>
          <HiringHelpForm />
        </div>
      );
    case "links": {
      const live = block.to.filter((key): key is MarketingRoute => isLive(key) && Boolean(linkLabel[key]));
      if (live.length === 0) return null;
      return (
        <ul className="mt-5 space-y-1">
          {live.map((key) => (
            <li key={key}>
              <a
                href={pages[key].path}
                className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink"
              >
                <span className="underline decoration-brand decoration-2 underline-offset-4">{linkLabel[key]}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      );
    }
    case "aside":
      return (
        <blockquote className="mt-4 border-l-4 border-brand bg-canvas px-5 py-4">
          <p className="text-base leading-7 text-ink-muted">{block.text}</p>
          <footer className="mt-2 text-sm font-semibold text-ink">{block.title}</footer>
        </blockquote>
      );
  }
}

function DraftBanner({ guide }: { guide: GuideContent }) {
  return (
    <aside className="border-b border-amber-400 bg-amber-50 text-amber-950" aria-label="Draft status">
      <div className="mx-auto max-w-6xl px-4 py-4 text-sm leading-6 sm:px-6">
        <p className="font-semibold">Draft preview — not published, returns 404 in production. All guide text is draft copy.</p>
        <p className="mt-1">
          Proposed author: {guide.author.name}
          {guide.reviewer ? ` · proposed reviewer: ${guide.reviewer.name}` : ""} — not credited until they approve.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {guide.beforePublishing.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
