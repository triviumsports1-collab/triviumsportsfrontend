/**
 * SEO strategy Phase 1 landing pages (P1.1–P1.4) — DRAFT CONTENT.
 *
 * These pages render only when their `status` in lib/seo.ts is "live" (or locally with
 * TRIVIUM_DRAFT_PREVIEW=1). Until then they return 404, are noindex and are not in the
 * sitemap or internal links.
 *
 * Copy provenance:
 * - Fields that IMPORT from legacy.ts / landings.ts / marketing.ts are approved copy,
 *   reused verbatim as the strategy's wireframes specify.
 * - Sections marked `review: true` are NEW draft wording written for these pages. They
 *   need marketing + counsel sign-off (and ops confirmation where noted) before publishing.
 * - `beforePublishing` lists what the strategy's publish gate still requires: 900+ words of
 *   page-specific copy and at least one first-hand element (founder/advisor quote, or an
 *   anonymised placement story with written consent). Do not invent these.
 *
 * Guardrails (enforced by scripts/phrase-denylist.js — see COMPLIANCE_TERMS there): no visa
 * promises or category names, no outcome promises, no cost or speed claims, no salary figures.
 * The only immigration line is the approved "We work with immigration counsel."
 */
import { coachLanding, playerLanding, visaDisclaimer } from "@/lib/content/landings";
import { legacyClubFaqs, legacyClubs, legacyCoachFaqs, legacyHowItWorks } from "@/lib/content/legacy";
import { faqGroups, jobRoles } from "@/lib/content/marketing";
import { routes } from "@/lib/site";

export type LandingSection =
  | { kind: "prose"; heading: string; paragraphs: readonly string[]; review?: boolean }
  | { kind: "list"; heading: string; lede?: string; items: readonly string[]; review?: boolean }
  | {
      kind: "cards";
      heading: string;
      lede?: string;
      items: readonly { title: string; body: string }[];
      review?: boolean;
    }
  | {
      kind: "link";
      heading: string;
      paragraphs: readonly string[];
      href: string;
      label: string;
      review?: boolean;
    };

export type LandingContent = {
  kicker: string;
  /** H1 proposed in the SEO strategy (needs sign-off with the page). */
  title: string;
  lede: string;
  heroImage: string;
  heroAlt: string;
  primaryCta: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  /** Visible breadcrumb trail after Home (parent, then this page). */
  crumbs: readonly { name: string; href: string }[];
  sections: readonly LandingSection[];
  faqHeading: string;
  faqs: readonly { q: string; a: string }[];
  intake: { path: "coach" | "player" | "club"; anchor: string };
  cta: { title: string; lede: string; label: string };
  disclaimer: string;
  /**
   * First-hand proof (SEO strategy task 14): director quotes or anonymised placement
   * stories. Real material only, and only with written consent on file — the literal
   * `consentOnFile: true` is required so an entry cannot be added without that decision.
   */
  proof?: readonly { quote: string; attribution: string; consentOnFile: true }[];
  beforePublishing: readonly string[];
};

const FIRST_HAND =
  "Add at least one first-hand element: a founder or advisor quote, or an anonymised placement story with written consent.";
const WORD_FLOOR =
  "Expand page-specific copy to the strategy's 900-word floor (reused pillar cards do not count).";

/** First two sentences of the approved visaDisclaimer (club- and player-facing pages). */
const shortDisclaimer =
  "Trivium Sports is not a law firm and does not provide immigration advice. We work with immigration counsel.";

const clubDirectsTennis = faqGroups[2].items[0];
const clubImmigrationQuestion = faqGroups[2].items[1];

// ── P1.1 /hire-international-tennis-coaches ──────────────────────────────────────────
export const hireInternationalContent: LandingContent = {
  kicker: "For clubs & academies",
  title: "Hire international tennis coaches for your U.S. club",
  lede: "Many international coaches trained abroad, then played college tennis in the U.S. We introduce clubs to coaches whose level, teaching range, and dates fit the program.",
  heroImage: "/images/clubs-hero.jpg",
  heroAlt: "Outdoor hard courts at a U.S. tennis club",
  primaryCta: { href: "#club-intake", label: "Share your staffing needs" },
  secondaryCta: { href: routes.clubs, label: "Clubs & academies" },
  crumbs: [
    { name: "Clubs & academies", href: routes.clubs },
    { name: "Hire international tennis coaches", href: routes.hireInternational },
  ],
  sections: [
    {
      kind: "prose",
      heading: "Why clubs look internationally",
      review: true,
      paragraphs: [
        "Many international coaches came through the U.S. college game after years of training abroad. They bring a tournament-level standard, habits built on clay and hard courts, and often a second or third language that members and visiting families notice.",
        "For a director, that background shows up on court: a junior clinic that keeps its tempo, an adult group that is coached rather than supervised, and a private lesson that holds a standard from the first ball.",
      ],
    },
    {
      kind: "list",
      heading: "What a Trivium shortlist includes",
      review: true,
      lede: legacyClubs.expectP2,
      items: [
        "Tennis level and playing background",
        "Teaching range: group clinics, private lessons, junior development, and adult 3.0–4.5 programming",
        "The dates the coach can be on court",
        "Where the coach can live",
      ],
    },
    {
      kind: "cards",
      heading: "How a search works",
      items: legacyHowItWorks.clubSteps.map((step) => ({ title: step.t, body: step.d })),
    },
    {
      kind: "prose",
      heading: "Work authorization, stated plainly",
      // Approved /faq answer, verbatim. No category names, no outcome language.
      paragraphs: [clubImmigrationQuestion.a],
    },
    {
      kind: "list",
      heading: "Have this ready for the first call",
      review: true,
      items: [
        "The weekly court hours and programs the new coach will cover",
        "Season start and end dates",
        "Whether the club can help with housing",
        "The certifications you expect a coach to hold",
      ],
    },
  ],
  faqHeading: "Questions directors ask",
  faqs: [legacyClubFaqs[0], legacyClubFaqs[1], clubDirectsTennis],
  intake: { path: "club", anchor: "club-intake" },
  cta: { title: legacyClubs.ctaTitle, lede: legacyClubs.ctaLede, label: "Request coaches" },
  disclaimer: shortDisclaimer,
  beforePublishing: [
    WORD_FLOOR,
    FIRST_HAND,
    "Marketing sign-off on the H1, meta title and description, and every section marked as draft.",
    "Counsel review: the page mentions work authorization.",
  ],
};

// ── P1.2 /opt-tennis-coach-jobs ──────────────────────────────────────────────────────
export const optCoachJobsContent: LandingContent = {
  kicker: coachLanding.kicker,
  title: "Tennis coaching roles for coaches on OPT",
  lede: coachLanding.lede,
  heroImage: "/images/coaches-hero.jpg",
  heroAlt: "A tennis coach feeding balls on a U.S. club court",
  primaryCta: { href: `${routes.getStarted}?path=coach`, label: "Tell us about you" },
  secondaryCta: { href: routes.afterCollege, label: "Coaching after College" },
  crumbs: [
    { name: "Coaches", href: routes.coaches },
    { name: "OPT tennis coach roles", href: routes.optCoachJobs },
  ],
  sections: [
    {
      kind: "cards",
      heading: "The role types clubs ask about",
      items: jobRoles,
    },
    {
      kind: "list",
      heading: coachLanding.proof[0].title,
      items: coachLanding.proof[0].items,
    },
    {
      kind: "link",
      heading: "How OPT fits",
      paragraphs: [legacyCoachFaqs[3].a],
      href: routes.afterCollege,
      label: "Coaching after College",
    },
    {
      kind: "list",
      heading: coachLanding.proof[1].title,
      items: coachLanding.proof[1].items,
    },
  ],
  faqHeading: "Coach questions",
  faqs: [legacyCoachFaqs[1], legacyCoachFaqs[2], legacyCoachFaqs[5]],
  intake: { path: "coach", anchor: "coach-intake" },
  cta: {
    title: "Start with your tennis story.",
    lede: "Tell us when you can be on court. Your school’s DSO makes the final decision.",
    label: "Tell us about you",
  },
  disclaimer: visaDisclaimer,
  beforePublishing: [
    WORD_FLOOR,
    FIRST_HAND,
    "Counsel check (strategy P1.2): confirm the H1 and lede do not read as a promise that OPT holders qualify for club roles.",
    "Marketing sign-off on the H1, meta title and description.",
  ],
};

// ── P1.3 /seasonal-tennis-coach-recruiting ───────────────────────────────────────────
export const seasonalRecruitingContent: LandingContent = {
  kicker: "For clubs & academies",
  title: "Seasonal tennis coaches for summer and winter programs",
  lede: legacyClubs.whoBody,
  heroImage: "/images/about-court.jpg",
  heroAlt: "Tennis club grounds with several outdoor courts",
  primaryCta: { href: "#club-intake", label: "Share your staffing needs" },
  secondaryCta: { href: routes.clubs, label: "Clubs & academies" },
  crumbs: [
    { name: "Clubs & academies", href: routes.clubs },
    { name: "Seasonal tennis coach recruiting", href: routes.seasonalRecruiting },
  ],
  sections: [
    {
      kind: "cards",
      heading: "Two seasons, two calendars",
      review: true,
      items: [
        {
          title: "Summer season",
          body: "Typically May to September at clubs with an outdoor summer peak, common across the Northeast and Midwest: camps, junior clinics, and member events.",
        },
        {
          title: "Winter season",
          body: "Typically November to April in warm-weather markets such as Florida, Arizona, and Southern California: adult clinics, private lessons, and visiting members.",
        },
      ],
    },
    {
      kind: "prose",
      heading: "Plan the search early",
      review: true,
      paragraphs: [
        legacyClubFaqs[0].a,
        "Share your season dates in the club intake and we will build a curated shortlist around them.",
      ],
    },
    {
      kind: "list",
      heading: "What a seasonal coach covers",
      review: true,
      items: ["Camps and junior clinics", "Adult group clinics", "Private lessons", "Member events and round robins"],
    },
    {
      kind: "prose",
      heading: "Seasonal or year-round",
      paragraphs: [legacyClubFaqs[1].a],
    },
  ],
  faqHeading: "Questions directors ask",
  faqs: [legacyClubFaqs[0], clubDirectsTennis, clubImmigrationQuestion],
  intake: { path: "club", anchor: "club-intake" },
  cta: { title: legacyClubs.ctaTitle, lede: legacyClubs.ctaLede, label: "Request coaches" },
  disclaimer: shortDisclaimer,
  beforePublishing: [
    WORD_FLOOR,
    FIRST_HAND,
    "Ops to confirm the season month ranges and add the recruiting-timeline guidance (when to start each search). The strategy calls for a timeline diagram here.",
    "Marketing sign-off on the H1, meta title and description, and every section marked as draft.",
  ],
};

// ── P1.4 /us-tennis-academy-placement ────────────────────────────────────────────────
export const academyPlacementContent: LandingContent = {
  kicker: playerLanding.kicker,
  title: "U.S. tennis academy placement for international players",
  lede: playerLanding.lede,
  heroImage: "/images/players-hero.jpg",
  heroAlt: "A professional tennis player practicing on an outdoor hard court",
  primaryCta: { href: "#player-intake", label: "Share your goals" },
  secondaryCta: { href: routes.players, label: "International players" },
  crumbs: [
    { name: "Players", href: routes.players },
    { name: "U.S. tennis academy placement", href: routes.academyPlacement },
  ],
  sections: [
    {
      kind: "prose",
      heading: "Who it is for",
      // Approved copy from /players, verbatim.
      paragraphs: [
        "Player management here means one professional point of contact for an international professional athlete who wants academy placement, a defined training block, or competition planning in the United States. It is not college recruiting.",
      ],
    },
    {
      kind: "list",
      heading: "How we shortlist academies",
      review: true,
      lede: playerLanding.help[1].body,
      items: [
        "Your level and the level of the training group",
        "Coaching style and weekly load",
        "Surface and sparring depth",
        "Region and season",
        "Your budget",
      ],
    },
    {
      kind: "cards",
      heading: "Choose the shape of the stay",
      items: playerLanding.compare,
    },
    {
      kind: "prose",
      heading: "What we plan, and what stays on court",
      paragraphs: [
        playerLanding.pillars[3].body,
        "We work with immigration counsel so athletes can train and compete in the U.S.",
      ],
    },
  ],
  faqHeading: "Player questions",
  faqs: faqGroups[1].items,
  intake: { path: "player", anchor: "player-intake" },
  cta: {
    title: "Share your goals",
    lede: "Level, dates, and whether you want a training block, an academy season, or a competition calendar.",
    label: "Share your goals",
  },
  disclaimer: shortDisclaimer,
  beforePublishing: [
    WORD_FLOOR,
    FIRST_HAND,
    "Ops to confirm the meta description's \"trial week\" reflects a service Trivium offers.",
    "Marketing sign-off on the H1, meta title and description, and every section marked as draft.",
  ],
};
