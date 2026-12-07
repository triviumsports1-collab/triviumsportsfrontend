/**
 * SEO strategy Phase 3 — programmatic ROLE and STATE pages. DRAFT CONTENT.
 *
 * The strategy's warning applies: templated pages with swapped names are what Google's
 * doorway-page and scaled-content policies target. So every page here must pass the
 * strategy's publish gate before its `status` in lib/seo.ts may become "live":
 *   1. at least 400 words unique to that page;
 *   2. at least one first-hand element — a consented director quote or placement summary
 *      (`proof`), or, for states, Trivium's own observation of that market (`observation`);
 *   3. counsel and ops sign-off.
 * Rule 2 is enforced below: the build fails if a live page has no first-hand element.
 *
 * Copy provenance: fields imported from legacy.ts / landings.ts / marketing.ts are approved
 * copy, reused verbatim. Sections marked `review: true` are new draft wording.
 * Guardrails: never JobPosting on these pages, no salary figures, no visa promises,
 * no "most requested" claims without Trivium's own data.
 */
import { jobsLanding, visaDisclaimer } from "@/lib/content/landings";
import { legacyAbout, legacyClubs, legacyCoachFaqs } from "@/lib/content/legacy";
import { faqGroups, jobRoles } from "@/lib/content/marketing";
import type { LandingContent } from "@/lib/content/phase1-landings";
import { isLive, type MarketingRoute } from "@/lib/seo";
import { routes } from "@/lib/site";

const shortDisclaimer =
  "Trivium Sports is not a law firm and does not provide immigration advice. We work with immigration counsel.";
const GATE = [
  "Publish gate (strategy): at least 400 words unique to this page.",
  "Publish gate: add a first-hand element — a director quote or anonymised placement summary with written consent (`proof`). The build refuses to publish without one.",
  "Publish gate: counsel and ops sign-off.",
];

const isJobBoardQuestion = faqGroups[0].items[1]; // "Is this a job board…?" — approved
const whoDirects = faqGroups[2].items[0];
const noExperienceNeeded = legacyCoachFaqs[2];

const roleFaqs = [isJobBoardQuestion, noExperienceNeeded, whoDirects] as const;

export type RolePage = {
  key: MarketingRoute;
  content: LandingContent;
  occupation: { name: string; skills: readonly string[]; qualifications: readonly string[] };
  related: readonly MarketingRoute[];
};

const certificationsLine =
  "Many clubs ask for a teaching certification from the RSPA (formerly the USPTA) or the PTR, and for USTA Safe Play approval when the role includes juniors.";

function roleContent(opts: {
  roleIndex: number;
  key: MarketingRoute;
  path: string;
  crumb: string;
  title: string;
  heroImage: string;
  heroAlt: string;
  week: readonly string[];
  skills: readonly string[];
}): LandingContent {
  const role = jobRoles[opts.roleIndex];
  return {
    kicker: jobsLanding.kicker,
    title: opts.title,
    lede: role.body,
    heroImage: opts.heroImage,
    heroAlt: opts.heroAlt,
    primaryCta: { href: "#coach-intake", label: "Tell us about you" },
    secondaryCta: { href: routes.jobs, label: "Tennis coaching jobs, USA" },
    crumbs: [
      { name: "Tennis coaching jobs USA", href: routes.jobs },
      { name: opts.crumb, href: opts.path },
    ],
    sections: [
      { kind: "list", heading: "What the role looks like at a U.S. club", review: true, items: opts.week },
      {
        kind: "list",
        heading: "Skills and certifications directors ask for",
        review: true,
        lede: certificationsLine,
        items: opts.skills,
      },
      {
        kind: "link",
        heading: "For coaches",
        paragraphs: [jobsLanding.lede],
        href: `${routes.getStarted}?path=coach`,
        label: "Tell us about you",
      },
      {
        kind: "link",
        heading: "For clubs",
        paragraphs: [legacyClubs.lede],
        href: routes.clubs,
        label: "Clubs & academies",
      },
    ],
    faqHeading: "Questions coaches ask",
    faqs: roleFaqs,
    intake: { path: "coach", anchor: "coach-intake" },
    cta: { title: "Start with your tennis story.", lede: "Tell us when you can be on court. Your school’s DSO makes the final decision.", label: "Tell us about you" },
    disclaimer: shortDisclaimer,
    beforePublishing: [...GATE, "Marketing sign-off on the H1, meta title and description, and every section marked as draft."],
  };
}

const allRoles: MarketingRoute[] = ["roleClubPro", "roleHighPerformance", "roleJuniorDevelopment", "roleAssistantDirector"];
const siblingsOf = (key: MarketingRoute): MarketingRoute[] => [
  ...allRoles.filter((role) => role !== key),
  "hireInternational",
  "jobs",
];

export const rolePages: readonly RolePage[] = [
  {
    key: "roleClubPro",
    content: roleContent({
      roleIndex: 0,
      key: "roleClubPro",
      path: routes.roleClubPro,
      crumb: "Club tennis professional",
      title: "Club tennis professional jobs in the USA",
      heroImage: "/images/coaches-hero.jpg",
      heroAlt: "A tennis coach feeding balls on a U.S. club court",
      week: [
        "Mornings: adult group clinics and league practice.",
        "Afternoons: junior programs after school.",
        "Evenings: private lessons and adult drills.",
        "Weekends: round robins, member events, and junior match play.",
      ],
      skills: [
        "Clean feeding and demonstration for a full teaching day",
        "Teaching range: beginners through competitive adult players",
        "Running a group clinic with clear organisation",
        "Member communication and event hosting",
      ],
    }),
    occupation: {
      name: "Club tennis professional",
      skills: ["Group clinics", "Private lessons", "Junior programs", "Adult league coaching", "Member events"],
      qualifications: ["Competitive playing background", "Teaching certification (RSPA or PTR)", "USTA Safe Play approval for junior work"],
    },
    related: siblingsOf("roleClubPro"),
  },
  {
    key: "roleHighPerformance",
    content: roleContent({
      roleIndex: 1,
      key: "roleHighPerformance",
      path: routes.roleHighPerformance,
      crumb: "High-performance coach",
      title: "High-performance tennis coach jobs in the USA",
      heroImage: "/images/players-hero.jpg",
      heroAlt: "A professional tennis player practicing on an outdoor hard court",
      week: [
        "Training blocks for tournament juniors, often after school or in academy day programs.",
        "Individual sessions on patterns, footwork, and match preparation.",
        "Planning, video review, and progress notes with players and families.",
        "Weekend tournaments, as the program schedules them.",
      ],
      skills: [
        "A strong playing record and the ability to hit with advanced juniors",
        "Building individual development plans",
        "Structuring drills at tournament intensity",
        "Working with parents and other coaches on a player's calendar",
      ],
    }),
    occupation: {
      name: "High-performance tennis coach",
      skills: ["Tournament player development", "Pattern and match-play training", "Individual development plans"],
      qualifications: ["College or professional-level playing record", "Teaching certification (RSPA or PTR)", "USTA Safe Play approval"],
    },
    related: siblingsOf("roleHighPerformance"),
  },
  {
    key: "roleJuniorDevelopment",
    content: roleContent({
      roleIndex: 2,
      key: "roleJuniorDevelopment",
      path: routes.roleJuniorDevelopment,
      crumb: "Junior development coach",
      title: "Junior development tennis coach jobs in the USA",
      heroImage: "/images/after-college-body.jpg",
      heroAlt: "A former college player hitting a forehand on an outdoor hard court",
      week: [
        "After-school 10-and-under groups using red, orange, and green ball progressions.",
        "Middle-school and high-school groups preparing for team seasons.",
        "Weekend match play and junior events.",
        "Summer and holiday camps.",
      ],
      skills: [
        "Progressions that keep young players improving and engaged",
        "Organising large groups safely",
        "Clear, calm communication with parents",
        "Growing a program from season to season",
      ],
    }),
    occupation: {
      name: "Junior development tennis coach",
      skills: ["Youth progressions (red, orange, green ball)", "Group management", "Parent communication", "Camps"],
      qualifications: ["Competitive playing background", "Teaching certification (RSPA or PTR)", "USTA Safe Play approval"],
    },
    related: siblingsOf("roleJuniorDevelopment"),
  },
  {
    key: "roleAssistantDirector",
    content: roleContent({
      roleIndex: 3,
      key: "roleAssistantDirector",
      path: routes.roleAssistantDirector,
      crumb: "Assistant tennis director",
      title: "Assistant tennis director jobs at U.S. clubs",
      heroImage: "/images/about-court.jpg",
      heroAlt: "Tennis club grounds with several outdoor courts",
      week: [
        "Own a block of courts and the programs on them.",
        "Plan clinics, leagues, and member events with the director of tennis.",
        "Mentor and schedule younger pros.",
        "Keep busy weekend mornings running on time.",
      ],
      skills: [
        "Several seasons of club teaching across levels",
        "Program planning and court scheduling",
        "Leading and developing staff",
        "Member relationships and event management",
      ],
    }),
    occupation: {
      name: "Assistant tennis director",
      skills: ["Program management", "Staff mentoring", "Court scheduling", "Member events"],
      qualifications: ["Several seasons of club teaching", "Teaching certification (RSPA or PTR)"],
    },
    related: siblingsOf("roleAssistantDirector"),
  },
];

// ── State pages ──────────────────────────────────────────────────────────────────────

export type StatePage = {
  key: MarketingRoute;
  slug: string;
  name: string;
  /** USPS code, used to list live roles in that state once the /jobs board is public. */
  code: string;
  content: LandingContent;
  /**
   * Trivium's own observation of this market — the strategy's required first-hand box.
   * Written by ops from real placements or club conversations. Never invented.
   */
  observation?: string;
};

export const statePages: readonly StatePage[] = [
  {
    key: "stateArizona",
    slug: "arizona",
    name: "Arizona",
    code: "AZ",
    content: {
      kicker: jobsLanding.kicker,
      title: "Tennis coaching jobs in Arizona",
      lede: "Arizona tennis runs on the Phoenix Valley calendar: busy courts from fall through spring, and early starts once the summer heat arrives.",
      heroImage: "/images/clubs-hero.jpg",
      heroAlt: "Outdoor hard courts at a U.S. tennis club",
      primaryCta: { href: "#coach-intake", label: "Tell us about you" },
      secondaryCta: { href: routes.clubs, label: "Clubs & academies" },
      crumbs: [
        { name: "Tennis coaching jobs USA", href: routes.jobs },
        { name: "Arizona", href: routes.stateArizona },
      ],
      sections: [
        {
          kind: "prose",
          heading: "Tennis in Arizona",
          review: true,
          paragraphs: [
            "Most club tennis in Arizona is played outdoors on hard courts. Programs are busiest in the cooler months, when seasonal residents return and the weather suits all-day tennis.",
            "In summer, clubs move clinics and lessons to early mornings and evenings, and some programs slow down. Coaches who can work the busy season and adapt to the summer schedule are easier to place.",
          ],
        },
        {
          kind: "list",
          heading: "Where the courts are",
          review: true,
          lede: "Club, resort, and academy tennis concentrates in the Phoenix Valley, with a second market around Tucson.",
          items: ["Phoenix", "Scottsdale", "Mesa", "Chandler and Gilbert", "Tempe", "Tucson"],
        },
        {
          kind: "list",
          heading: "Types of tennis employers",
          review: true,
          items: ["Private and country clubs", "Resort tennis programs", "Public tennis centers", "Junior and high-performance academies"],
        },
        {
          kind: "prose",
          heading: "Trivium in the Phoenix Valley",
          // Approved founder bio, verbatim.
          paragraphs: [legacyAbout.founders[0].body],
        },
        {
          kind: "link",
          heading: "For clubs in Arizona",
          paragraphs: [legacyClubs.lede],
          href: routes.clubs,
          label: "Clubs & academies",
        },
      ],
      faqHeading: "Questions coaches ask",
      faqs: roleFaqs,
      intake: { path: "coach", anchor: "coach-intake" },
      cta: { title: "Start with your tennis story.", lede: "Tell us when you can be on court. Your school’s DSO makes the final decision.", label: "Tell us about you" },
      disclaimer: visaDisclaimer,
      beforePublishing: [
        ...GATE.slice(0, 1),
        "Publish gate: ops writes Trivium's own observation of the Arizona market (`observation`) — e.g. what directors there ask for and when. The build refuses to publish without it.",
        GATE[2],
        "Ops to confirm the season description and metro list; add which role types Arizona clubs actually request (only from Trivium's own data).",
      ],
    },
  },
];

/**
 * States from the strategy (P3.5–P3.12) that have NO page yet. The strategy adds a state only
 * after a placement or an active club conversation there; add it to `statePages` (and a
 * lib/seo.ts entry) at that point, never as an empty template.
 */
export const plannedStates = [
  { name: "Florida", slug: "florida", title: "Tennis Coaching Jobs in Florida | Clubs & Academies" },
  { name: "California", slug: "california", title: "Tennis Coaching Jobs in California | Clubs & Academies" },
  { name: "Texas", slug: "texas", title: "Tennis Coaching Jobs in Texas | Clubs & Academies" },
  { name: "New York", slug: "new-york", title: "Tennis Coaching Jobs in New York | Clubs & Academies" },
  { name: "New Jersey", slug: "new-jersey", title: "Tennis Coaching Jobs in New Jersey | Clubs & Academies" },
  { name: "Georgia", slug: "georgia", title: "Tennis Coaching Jobs in Georgia | Clubs & Academies" },
  { name: "the Carolinas", slug: "carolinas", title: "Tennis Coaching Jobs in the Carolinas | Clubs & Resorts" },
] as const;

export function stateBySlug(slug: string): StatePage | undefined {
  return statePages.find((state) => state.slug === slug);
}

// Publish gate, rule 2 (first-hand element), enforced at build time.
for (const role of rolePages) {
  if (isLive(role.key) && !role.content.proof?.length) {
    throw new Error(`lib/content/programmatic.ts: "${role.key}" is live without a first-hand element (proof).`);
  }
}
for (const state of statePages) {
  if (isLive(state.key) && !state.observation?.trim() && !state.content.proof?.length) {
    throw new Error(`lib/content/programmatic.ts: "${state.key}" is live without Trivium's observation or proof.`);
  }
}
