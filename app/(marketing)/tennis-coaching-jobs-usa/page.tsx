import { AudienceGuides } from "@/components/marketing/audience-guides";
import { linkLabel, RelatedLinks } from "@/components/marketing/related-links";
import {
  Card,
  CtaBand,
  MediaSplit,
  PageHero,
  PrimaryLink,
  Section,
} from "@/components/marketing/page-shell";
import { PageSeo } from "@/components/seo/page-seo";
import { jobsLanding } from "@/lib/content/landings";
import { jobRoles } from "@/lib/content/marketing";
import { jobRolesItemListJsonLd, roleTypePages } from "@/lib/schema";
import { isLive, pageMetadata, pages } from "@/lib/seo";
import { routes } from "@/lib/site";

export const metadata = pageMetadata("jobs");

export default function TennisCoachingJobsPage() {
  return (
    <main>
      <PageSeo page="jobs" crumbName="Tennis coaching jobs USA" extras={[jobRolesItemListJsonLd()]} />
      <PageHero
        crumbs={[{ name: "Tennis coaching jobs USA", href: routes.jobs }]}
        kicker={jobsLanding.kicker}
        title={jobsLanding.title}
        tagline={jobsLanding.tagline}
        lede={jobsLanding.lede}
        image="/images/jobs-hero.jpg"
        imageAlt="A tennis coach standing by the net on a sunlit club court"
        actions={<PrimaryLink href={`${routes.getStarted}?path=coach`}>I am a Coach</PrimaryLink>}
      />

      <Section>
        <MediaSplit
          src="/images/jobs-body.jpg"
          alt="A coach and player talking beside the net after practice"
          reverse
        >
          <h2 className="text-3xl font-semibold tracking-tight">Role types U.S. clubs ask us about</h2>
          <p className="mt-4 text-base leading-7 text-ink-muted">
            These are the tennis jobs directors describe to us. They are not live listings, and there
            is no public apply button until a role is actually open.
          </p>
        </MediaSplit>
        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {jobRoles.map((role, index) => {
            // Phase 3: link the approved card to its role page once that page is live.
            const roleKey = roleTypePages[index];
            const live = roleKey && isLive(roleKey);
            return (
              <li key={role.title}>
                <Card title={role.title}>
                  <p>{role.body}</p>
                  {live ? (
                    <p className="mt-4">
                      <a
                        href={pages[roleKey].path}
                        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink"
                      >
                        <span className="underline decoration-brand decoration-2 underline-offset-4">
                          {linkLabel[roleKey]}
                        </span>
                        <span aria-hidden="true">→</span>
                      </a>
                    </p>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      </Section>

      <CtaBand
        title="Tell us how you coach."
        lede="A considered introduction to a U.S. club starts with your tennis background, not a scraped ad."
        href={`${routes.getStarted}?path=coach`}
        label="I am a Coach"
      />
      <AudienceGuides audience="Coaches" />
      <RelatedLinks page="jobs" />
    </main>
  );
}
