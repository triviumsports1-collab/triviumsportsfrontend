import { blogOpen } from "@/lib/blog/public";
import { isLive } from "@/lib/seo";
import { routes, site, whatsappUrl } from "@/lib/site";
import { TriviumLogo } from "@/components/marketing/tennis-mark";

/**
 * SEO strategy Phase 1 landing pages, linked from the footer under their audience.
 * Labels are the short names the pages use in their own breadcrumbs. Each link renders
 * only while its page is live, so the footer can never point at a draft (404).
 */
const landingLink = (key: Parameters<typeof isLive>[0], href: string, label: string) =>
  isLive(key) ? [{ href, label }] : [];

const columns = [
  {
    title: "Coaches",
    links: [
      { href: routes.coaches, label: "Coaches already in the U.S." },
      { href: routes.afterCollege, label: "Coaching after College" },
      { href: routes.jobs, label: "Tennis coaching jobs, USA" },
      ...landingLink("optCoachJobs", routes.optCoachJobs, "OPT tennis coach roles"),
    ],
  },
  {
    title: "Clubs & players",
    links: [
      { href: routes.clubs, label: "Clubs & academies" },
      ...landingLink("hireInternational", routes.hireInternational, "Hire international tennis coaches"),
      ...landingLink("seasonalRecruiting", routes.seasonalRecruiting, "Seasonal tennis coach recruiting"),
      { href: routes.players, label: "International players" },
      ...landingLink("academyPlacement", routes.academyPlacement, "U.S. tennis academy placement"),
      { href: routes.howItWorks, label: "How it works" },
    ],
  },
  {
    // SEO strategy Phase 2: the guides hub and every live guide.
    title: "Guides",
    links: [
      ...landingLink("guideBecomeCoach", routes.guideBecomeCoach, "How to become a tennis coach"),
      ...landingLink("guideCertifications", routes.guideCertifications, "Coach certifications compared"),
      ...landingLink("guideEarnings", routes.guideEarnings, "Tennis coach earnings"),
      ...landingLink("guideHireTennisPro", routes.guideHireTennisPro, "How to hire a tennis pro"),
      ...landingLink("guideJobDescription", routes.guideJobDescription, "Tennis pro job description"),
      ...landingLink("guideTrainingBlock", routes.guideTrainingBlock, "Planning a training block"),
      ...landingLink("guideCompetitionPlanning", routes.guideCompetitionPlanning, "Planning a competition calendar"),
      ...landingLink("guides", routes.guides, "All guides"),
    ],
  },
  {
    title: "Company",
    links: [
      { href: routes.about, label: "About" },
      ...(blogOpen ? [{ href: routes.blog, label: "Blog" }] : []),
      { href: routes.faq, label: "FAQ" },
      { href: routes.contact, label: "Contact" },
      { href: routes.privacy, label: "Privacy" },
      { href: routes.login, label: "Staff sign in" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer data-placement="footer" className="border-t border-line bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3 lg:grid-cols-[1.35fr_1fr_1fr_1fr_0.8fr] lg:gap-8">
        <div>
          <p>
            <TriviumLogo className="h-8 w-auto max-w-[220px] object-contain object-left" />
          </p>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            Connecting tennis coaches and players with U.S. clubs and academies.
          </p>
          <p className="mt-4 text-sm text-ink-muted">
            <a className="inline-flex min-h-11 items-center hover:text-ink" href={`mailto:${site.email}`}>
              {site.email}
            </a>
            <br />
            <a className="inline-flex min-h-11 items-center whitespace-nowrap hover:text-ink" href={whatsappUrl()}>
              WhatsApp {site.whatsappDisplay}
            </a>
          </p>
        </div>
        {columns.filter((column) => column.links.length > 0).map((column) => (
          <div key={column.title}>
            <p className="text-sm font-semibold text-ink">{column.title}</p>
            <ul className="mt-3 space-y-2 text-sm text-ink-muted">
              {column.links.map((link) => (
                <li key={link.href}>
                  <a className="inline-flex min-h-11 items-center hover:text-ink" href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:justify-between sm:px-6">
          <p>© 2026 Trivium Sports Inc.</p>
          <p>
            <a className="inline-flex min-h-11 items-center hover:text-ink" href={site.instagram}>
              Instagram
            </a>
            {" · "}
            <a className="inline-flex min-h-11 items-center hover:text-ink" href={site.linkedin}>
              LinkedIn
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
