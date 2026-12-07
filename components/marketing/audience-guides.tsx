import { linkLabel } from "@/components/marketing/related-links";
import { guides, type GuideContent } from "@/lib/content/guides";
import { isLive, pages } from "@/lib/seo";
import { routes } from "@/lib/site";

/**
 * "Guides" row (SEO strategy Phase 2: "/coaches, /clubs and /players each get a 'Guides'
 * row linking their two or three guides"). Lists the live guides written for one
 * audience, plus a link to the hub. Renders nothing until at least one is live.
 */
export function AudienceGuides({ audience }: { audience: GuideContent["audience"] }) {
  const items = guides.filter((guide) => guide.audience === audience && isLive(guide.key));
  if (items.length === 0) {
    return null;
  }
  return (
    <nav aria-labelledby={`guides-${audience}`} className="border-t border-line bg-canvas-elevated">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h2 id={`guides-${audience}`} className="text-sm font-semibold uppercase tracking-[0.18em] text-ink">
          Guides
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((guide) => (
            <li key={guide.key}>
              <a
                href={pages[guide.key].path}
                className="flex h-full flex-col rounded-2xl border border-line bg-canvas p-5 hover:border-brand"
              >
                <span className="font-semibold text-ink">{linkLabel[guide.key]}</span>
                <span className="mt-2 text-sm leading-6 text-ink-muted">{pages[guide.key].description}</span>
              </a>
            </li>
          ))}
        </ul>
        {isLive("guides") ? (
          <p className="mt-4">
            <a href={routes.guides} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink">
              <span className="underline decoration-brand decoration-2 underline-offset-4">All guides</span>
              <span aria-hidden="true">→</span>
            </a>
          </p>
        ) : null}
      </div>
    </nav>
  );
}
