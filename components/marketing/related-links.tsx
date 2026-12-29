import { isLive, pages, type MarketingRoute } from "@/lib/seo";

/**
 * Contextual internal links (SEO strategy §1.5 / task 4). Every marketing page
 * links to three related pages so hubs like /tennis-coaching-jobs-usa and /faq are
 * no longer reachable only from the footer.
 *
 * Link text = labels already approved in the footer / mobile nav (no new copy).
 * Phase 1 labels are the H1s proposed in the strategy; they only render once that
 * page is "live" (signed off), because drafts are filtered out below.
 */
export const linkLabel: Partial<Record<MarketingRoute, string>> = {
  coaches: "Coaches already in the U.S.",
  afterCollege: "Coaching after College",
  jobs: "Tennis coaching jobs, USA",
  clubs: "Clubs & academies",
  players: "International players",
  howItWorks: "How it works",
  about: "About",
  faq: "FAQ",
  contact: "Contact",
  hireInternational: "Hire international tennis coaches for your U.S. club",
  optCoachJobs: "Tennis coaching roles for coaches on OPT",
  seasonalRecruiting: "Seasonal tennis coaches for summer and winter programs",
  academyPlacement: "U.S. tennis academy placement for international players",
  // Phase 2 guides (labels = the strategy's proposed H1s; shown only once live).
  guides: "Guides for tennis coaches, players and U.S. clubs",
  guideBecomeCoach: "How to become a tennis coach in the USA",
  guideCertifications: "Tennis coach certifications compared",
  guideHireTennisPro: "How to hire a tennis pro",
  guideJobDescription: "Tennis pro job description template",
  guideInterviewQuestions: "Tennis coach interview questions",
  guideTrainingBlock: "Planning a tennis training block in the USA",
  guideCompetitionPlanning: "Planning a U.S. tennis competition calendar",
  guideEarnings: "What shapes tennis coach earnings in the USA",
  // Phase 3 (labels = the strategy's proposed H1s; shown only once live).
  roleClubPro: "Club tennis professional jobs in the USA",
  roleHighPerformance: "High-performance tennis coach jobs in the USA",
  roleJuniorDevelopment: "Junior development tennis coach jobs in the USA",
  roleAssistantDirector: "Assistant tennis director jobs at U.S. clubs",
  stateArizona: "Tennis coaching jobs in Arizona",
};

/**
 * Candidates in priority order; the first three that are live are shown.
 * Pages that render an AudienceGuides row do not repeat those guides here.
 */
const relatedMap: Partial<Record<MarketingRoute, MarketingRoute[]>> = {
  // Strategy §1.4: home links down to both club-side owners (/clubs via its feature card).
  home: ["hireInternational", "afterCollege", "guides", "jobs", "faq"],
  // Strategy §1.4: /coaches dropped OPT from its title and links to BOTH OPT owners first.
  coaches: ["optCoachJobs", "afterCollege", "jobs", "faq"],
  afterCollege: ["optCoachJobs", "coaches", "jobs", "faq"],
  jobs: ["roleClubPro", "roleHighPerformance", "roleJuniorDevelopment", "roleAssistantDirector", "stateArizona", "optCoachJobs", "hireInternational", "coaches", "afterCollege", "clubs"],
  clubs: ["hireInternational", "seasonalRecruiting", "howItWorks", "jobs", "faq"],
  players: ["academyPlacement", "howItWorks", "faq", "about"],
  howItWorks: ["coaches", "clubs", "players"],
  about: ["howItWorks", "guides", "faq", "contact"],
  faq: ["guides", "afterCollege", "clubs", "players"],
  contact: ["howItWorks", "faq", "about"],
  hireInternational: ["clubs", "seasonalRecruiting", "about"],
  optCoachJobs: ["afterCollege", "coaches", "jobs"],
  seasonalRecruiting: ["clubs", "hireInternational", "howItWorks", "faq"],
  academyPlacement: ["players", "howItWorks", "faq"],
};

export function relatedFor(page: MarketingRoute, candidates?: readonly MarketingRoute[]): MarketingRoute[] {
  return (candidates ?? relatedMap[page] ?? [])
    .filter((key) => key !== page && isLive(key) && linkLabel[key])
    .slice(0, 3);
}

export function RelatedLinks({
  page,
  candidates,
}: {
  page: MarketingRoute;
  /** Overrides the map (guides carry their own related list). */
  candidates?: readonly MarketingRoute[];
}) {
  const items = relatedFor(page, candidates);
  if (items.length === 0) {
    return null;
  }
  return (
    <nav aria-label="Related pages" className="border-t border-line bg-canvas">
      <ul className="mx-auto flex max-w-6xl flex-col gap-x-8 gap-y-1 px-4 py-6 sm:flex-row sm:flex-wrap sm:px-6">
        {items.map((key) => (
          <li key={key}>
            <a
              href={pages[key].path}
              className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink"
            >
              <span className="underline decoration-brand decoration-2 underline-offset-4 group-hover:decoration-ink">
                {linkLabel[key]}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
