import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { linkLabel, RelatedLinks } from "@/components/marketing/related-links";
import { PageSeo } from "@/components/seo/page-seo";
import { guides, guidesHub } from "@/lib/content/guides";
import { guideListJsonLd } from "@/lib/schema";
import { isLive, isRenderable, pageMetadata, pages, type MarketingRoute } from "@/lib/seo";
import { routes } from "@/lib/site";

// SEO strategy P2.1 — /guides hub (CollectionPage + ItemList). Draft until signed off,
// and only worth publishing once at least one guide is live. Lists live pages only.
export const metadata = pageMetadata("guides");

export default function GuidesHubPage() {
  if (!isRenderable("guides")) {
    notFound();
  }
  const draft = !isLive("guides");
  // In draft preview show every guide so reviewers see the whole hub; live shows live ones only.
  const visible = (key: MarketingRoute) => isLive(key) || draft;
  const groups = guidesHub.groups
    .map((group) => ({
      audience: group.audience,
      items: [
        ...guides.filter((guide) => guide.audience === group.audience).map((guide) => guide.key),
        ...group.pages,
      ].filter(visible),
    }))
    .filter((group) => group.items.length > 0);
  const listed = guides.filter((guide) => isLive(guide.key));

  return (
    <main>
      <PageSeo
        page="guides"
        crumbName="Guides"
        type="CollectionPage"
        extras={[guideListJsonLd(listed.map((guide) => ({ name: guide.title, path: pages[guide.key].path })))]}
      />
      {draft ? (
        <aside className="border-b border-amber-400 bg-amber-50 text-amber-950" aria-label="Draft status">
          <div className="mx-auto max-w-6xl px-4 py-4 text-sm leading-6 sm:px-6">
            <p className="font-semibold">Draft preview — not published, returns 404 in production. Shows draft pages too.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {guidesHub.beforePublishing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </aside>
      ) : null}
      <PageHero
        crumbs={[{ name: "Guides", href: routes.guides }]}
        kicker="Guides"
        title={guidesHub.title}
        lede={guidesHub.lede}
      />
      {groups.map((group, index) => (
        <Section key={group.audience} tone={index % 2 === 0 ? "elevated" : "default"}>
          <h2 className="text-3xl font-semibold tracking-tight">{group.audience}</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-2">
            {group.items.map((key) => (
              <li key={key}>
                <a
                  href={pages[key].path}
                  className="flex h-full flex-col rounded-3xl border border-line bg-canvas-elevated p-6 hover:border-brand"
                >
                  <span className="text-xl font-semibold tracking-tight text-ink">{linkLabel[key]}</span>
                  <span className="mt-3 text-sm leading-6 text-ink-muted">{pages[key].description}</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <RelatedLinks page="guides" candidates={["coaches", "clubs", "players"]} />
    </main>
  );
}
