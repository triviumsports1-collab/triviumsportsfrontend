import type { Metadata } from "next";
import { jobsBoardPublic, routes, site } from "@/lib/site";

export type SeoPage = {
  path: string;
  /**
   * Full document title, rendered as-is (no "%s | Trivium Sports" template), ≤ 60 chars.
   * Proposed in the SEO strategy §1.3 / §3 — metadata wording needs marketing sign-off.
   */
  title: string;
  /** ≤ 155 chars, drawn from approved copy. */
  description: string;
  /**
   * Keyword-ownership record (SEO strategy §1.3–1.4). Kept in code so two pages never
   * target the same head term; deliberately NOT emitted as a <meta name="keywords"> tag.
   */
  keywords: string[];
  /** Date the page's visible content last changed (drives sitemap lastmod and WebPage.dateModified). */
  updated: string;
  /** Hero / representative image, for WebPage.primaryImageOfPage. */
  image?: string;
  /** Parent page for 3-level breadcrumbs (Home › parent › page). */
  parent?: MarketingRoute;
  /**
   * "draft" pages render 404 + noindex and are left out of the sitemap and of
   * internal links. Flip to "live" only after counsel and ops sign-off.
   */
  status: "live" | "draft";
};

export type MarketingRoute = Exclude<keyof typeof routes, "blog" | "login" | "forgotPassword" | "dashboard">;

export const pages: Record<MarketingRoute, SeoPage> = {
  home: {
    path: routes.home,
    title: "Tennis Coach Placement for U.S. Clubs | Trivium Sports",
    description:
      "Trivium Sports places international and post-collegiate tennis coaches with U.S. clubs and academies. OPT, STEM OPT, and club-ready professionals.",
    keywords: ["tennis coach placement agency", "Trivium Sports"],
    updated: "2026-10-19",
    image: "/images/hero-tennis.jpg",
    status: "live",
  },
  coaches: {
    path: routes.coaches,
    title: "International Tennis Coach Placement in the USA",
    description:
      "For international tennis coaches already in the United States: introductions to U.S. clubs and academies. We work with immigration counsel.",
    keywords: [
      "international tennis coach placement USA",
      "tennis coach agency USA",
      "tennis coach recruiter",
    ],
    updated: "2026-10-19",
    image: "/images/coaches-hero.jpg",
    status: "live",
  },
  afterCollege: {
    path: routes.afterCollege,
    title: "Coaching After College Tennis: OPT & STEM OPT Explained",
    description:
      "OPT and STEM OPT in plain language for former college tennis players who want to coach at U.S. clubs. Your DSO decides; we work with immigration counsel.",
    keywords: [
      "coaching after college tennis",
      "OPT for college tennis players",
      "career after college tennis",
    ],
    updated: "2026-10-19",
    image: "/images/after-college-hero.jpg",
    status: "live",
  },
  jobs: {
    path: routes.jobs,
    title: "Tennis Coaching Jobs USA: Club & Academy Role Types",
    description:
      "Club pro, high-performance, junior development, and director-adjacent tennis roles at U.S. clubs. Share your background for a considered introduction.",
    keywords: ["tennis coaching jobs USA", "tennis pro jobs", "tennis instructor jobs"],
    updated: "2026-12-29",
    image: "/images/jobs-hero.jpg",
    status: "live",
  },
  jobsBoard: {
    path: routes.jobsBoard,
    title: "Open Tennis Coaching Roles at U.S. Clubs | Trivium Sports",
    description:
      "Open tennis coaching roles at U.S. clubs and academies, listed when a club role is ready to share.",
    keywords: ["open tennis coaching roles"],
    updated: "2026-10-15",
    parent: "jobs",
    status: "live",
  },
  players: {
    path: routes.players,
    title: "Tennis Player Management in the USA | Trivium Sports",
    description:
      "Player management for international professional athletes: U.S. academy placement, training blocks, and competition planning. Not college recruiting.",
    keywords: ["tennis player management USA", "tennis agent for pro players"],
    updated: "2026-10-19",
    image: "/images/players-hero.jpg",
    status: "live",
  },
  clubs: {
    path: routes.clubs,
    title: "Tennis Club Staffing Agency for U.S. Clubs | Trivium",
    description:
      "Year-round and seasonal tennis coach recruiting for U.S. clubs and academies. Curated shortlists, one point of contact, and check-ins after the start.",
    keywords: [
      "tennis club staffing agency",
      "tennis coach recruiting agency",
      "tennis academy staffing",
    ],
    updated: "2026-12-29",
    image: "/images/clubs-hero.jpg",
    status: "live",
  },
  howItWorks: {
    path: routes.howItWorks,
    title: "How Tennis Coach Placement Works | Trivium Sports",
    description:
      "Step-by-step: how Trivium Sports works with tennis coaches, international players, and U.S. clubs — intake, review, introduction, on-court presence.",
    keywords: ["how tennis coach placement works", "how Trivium Sports works"],
    updated: "2026-12-29",
    image: "/images/jobs-body.jpg",
    status: "live",
  },
  about: {
    path: routes.about,
    title: "About Trivium Sports | Tennis Coach Placement Agency",
    description:
      "Trivium Sports introduces tennis coaches and players to U.S. clubs and academies. Meet the founder and the advisory board.",
    keywords: ["Trivium Sports", "tennis coach placement agency"],
    updated: "2026-12-29",
    image: "/images/about-court.jpg",
    status: "live",
  },
  faq: {
    path: routes.faq,
    title: "Tennis Coach Placement FAQ: Coaches, Players, Clubs",
    description:
      "Answers for OPT tennis coaches, international players, and U.S. club directors working with Trivium Sports. We work with immigration counsel.",
    keywords: ["tennis coach placement FAQ", "OPT tennis coach questions"],
    updated: "2026-12-29",
    image: "/images/after-college-hero.jpg",
    status: "live",
  },
  contact: {
    path: routes.contact,
    title: "Contact Trivium Sports | Tennis Coach Placement",
    description:
      "Email, WhatsApp, and social channels for Trivium Sports, plus a message form for tennis coaches, players, and U.S. clubs.",
    keywords: ["contact Trivium Sports"],
    updated: "2026-10-19",
    image: "/images/coaches-hero.jpg",
    status: "live",
  },
  getStarted: {
    path: routes.getStarted,
    title: "Get Started: Tennis Coach, Player, or Club Intake",
    description:
      "Start with Trivium Sports by choosing tennis coach, player, or club. We ask only the questions that fit that path.",
    keywords: ["Trivium Sports intake"],
    updated: "2026-10-19",
    image: "/images/players-body.jpg",
    status: "live",
  },
  privacy: {
    path: routes.privacy,
    title: "Privacy Policy | Trivium Sports",
    description:
      "How Trivium Sports Inc. handles personal information submitted on this tennis website. Public forms do not request passport or EAD uploads.",
    keywords: [],
    updated: "2026-12-29",
    status: "live",
  },

  // ── Phase 1 landing pages (SEO strategy §3, P1.1–P1.4) — LIVE: approved by the site owner 2026-11-30 ──
  hireInternational: {
    path: routes.hireInternational,
    title: "Hire International Tennis Coaches for U.S. Clubs",
    description:
      "Hire international tennis coaches for your U.S. club: what a shortlist includes, how a search works, and what to have ready for the first call.",
    keywords: [
      "hire international tennis coaches",
      "international tennis coach recruitment",
      "foreign tennis pros for U.S. clubs",
    ],
    updated: "2026-12-29",
    image: "/images/clubs-body.jpg",
    parent: "clubs",
    status: "live",
  },
  optCoachJobs: {
    path: routes.optCoachJobs,
    title: "OPT Tennis Coach Jobs at U.S. Clubs | Trivium Sports",
    description:
      "Former college tennis players on OPT: how club coaching roles work, what directors look for, and how Trivium makes the introduction.",
    keywords: [
      "OPT tennis coach jobs",
      "tennis coaching jobs for OPT students",
      "OPT tennis jobs USA",
    ],
    updated: "2026-11-29",
    image: "/images/coaches-body.jpg",
    parent: "coaches",
    status: "live",
  },
  seasonalRecruiting: {
    path: routes.seasonalRecruiting,
    title: "Seasonal Tennis Coach Recruiting | Summer & Winter",
    description:
      "Summer and winter-season tennis pros for U.S. clubs and resorts. Plan early, get a curated shortlist, keep your program on schedule.",
    keywords: [
      "seasonal tennis pro recruiting",
      "summer tennis staff for clubs",
      "winter season tennis pro",
    ],
    updated: "2026-11-29",
    image: "/images/about-court.jpg",
    parent: "clubs",
    status: "live",
  },
  academyPlacement: {
    path: routes.academyPlacement,
    title: "U.S. Tennis Academy Placement for International Players",
    description:
      "Academy placement in the United States for international professional players: shortlist, trial week, training block, one contact.",
    keywords: [
      "U.S. tennis academy placement",
      "tennis academy USA for international players",
      "train at a U.S. tennis academy",
    ],
    updated: "2026-11-29",
    image: "/images/players-body.jpg",
    parent: "players",
    status: "live",
  },

  // ── Phase 2 authority hub (SEO strategy §3, P2.1–P2.8) — LIVE: approved by the site owner 2026-11-30 ──
  guides: {
    path: routes.guides,
    title: "Tennis Coaching Guides for Coaches & U.S. Clubs",
    description:
      "Practical guides on becoming a tennis coach in the USA, certifications, hiring a tennis pro, and planning a U.S. training block.",
    keywords: ["tennis coaching guides", "tennis coach resources"],
    updated: "2026-11-29",
    image: "/images/home-body.jpg",
    status: "live",
  },
  guideBecomeCoach: {
    path: routes.guideBecomeCoach,
    title: "How to Become a Tennis Coach in the USA (2027 Guide)",
    description:
      "Certifications, playing level, first roles, and the club interview: a step-by-step path to coaching tennis in the United States.",
    keywords: ["how to become a tennis coach in the USA", "tennis coach requirements", "how to become a tennis pro"],
    updated: "2026-11-29",
    image: "/images/coaches-hero.jpg",
    parent: "guides",
    status: "live",
  },
  guideCertifications: {
    path: routes.guideCertifications,
    title: "PTR vs RSPA (USPTA) vs USTA: Tennis Certifications",
    description:
      "PTR, RSPA (formerly USPTA), and USTA Coaching certification compared: levels, entry costs, workshops, and how USTA Coaching treats ITF levels.",
    keywords: ["tennis coach certification", "USPTA vs PTR", "PTR certification", "USPTA certification", "USTA coaching certification"],
    updated: "2026-12-29",
    image: "/images/coaches-body.jpg",
    parent: "guides",
    status: "live",
  },
  guideHireTennisPro: {
    path: routes.guideHireTennisPro,
    title: "How to Hire a Tennis Pro: Guide for U.S. Clubs",
    description:
      "A director's checklist for hiring a tennis pro: role scope, on-court trial, references, timing, and keeping coaches past year one.",
    keywords: ["how to hire a tennis pro", "hiring a tennis director", "tennis pro interview questions"],
    updated: "2026-12-29",
    image: "/images/clubs-body.jpg",
    parent: "guides",
    status: "live",
  },
  guideJobDescription: {
    path: routes.guideJobDescription,
    title: "Tennis Pro Job Description Template for Clubs",
    description:
      "Copy-ready tennis pro job description for U.S. clubs: duties, qualifications, certifications, and schedule. Free template.",
    keywords: ["tennis pro job description", "tennis coach job description template"],
    updated: "2026-12-29",
    image: "/images/jobs-body.jpg",
    parent: "guides",
    status: "live",
  },
  guideInterviewQuestions: {
    path: routes.guideInterviewQuestions,
    title: "20 Tennis Coach Interview Questions for Clubs",
    description:
      "Twenty interview questions for tennis coaches, pros, and directors, what a strong answer includes, a scoring scale, and tips for coaches.",
    keywords: ["tennis coach interview questions", "tennis pro interview questions", "tennis director interview questions"],
    updated: "2026-12-29",
    image: "/images/clubs-body.jpg",
    parent: "guides",
    status: "draft",
  },
  guideTrainingBlock: {
    path: routes.guideTrainingBlock,
    title: "Planning a Tennis Training Block in the USA",
    description:
      "How international pros plan a U.S. training block: length, academy fit, surface, sparring, and fitting it around tournaments.",
    keywords: ["tennis training block USA", "tennis training camp for pros", "off-season tennis training Florida"],
    updated: "2026-11-29",
    image: "/images/players-hero.jpg",
    parent: "guides",
    status: "live",
  },

  guideCompetitionPlanning: {
    path: routes.guideCompetitionPlanning,
    title: "U.S. Tennis Tournament Planning for Pro Players",
    description:
      "Build a U.S. competition calendar: how to choose events, group travel, and protect recovery weeks for international professional players.",
    keywords: ["U.S. tennis tournament planning", "ITF tournaments USA", "UTR Pro tour USA"],
    updated: "2026-11-29",
    image: "/images/players-body.jpg",
    parent: "guides",
    status: "live",
  },

  guideEarnings: {
    path: routes.guideEarnings,
    title: "Tennis Coach Salary in the USA: What Shapes Earnings",
    description:
      "How tennis coach earnings work at U.S. clubs and academies: lessons, clinics, seasons, and role level, with public BLS data cited.",
    keywords: ["tennis coach salary USA", "how much do tennis pros make"],
    updated: "2026-11-30",
    image: "/images/jobs-hero.jpg",
    parent: "guides",
    // Strategy P2.6 asked to hold this for ops + counsel; published on the site owner's instruction 2026-11-30.
    status: "live",
  },

  // ── Phase 3 programmatic pages (SEO strategy §3, P3.1–P3.4 roles, P3.8 Arizona) ──
  // Publish gate (strategy): ≥ 400 words unique to the page, ≥ 1 first-hand element,
  // counsel + ops sign-off. lib/content/programmatic.ts enforces the first-hand part.
  roleClubPro: {
    path: routes.roleClubPro,
    title: "Club Tennis Professional Jobs in the USA",
    description:
      "What U.S. clubs expect from a club tennis pro: clinics, privates, adult leagues, junior programs, and how Trivium introduces coaches.",
    keywords: ["club tennis professional jobs", "club tennis pro jobs", "teaching pro jobs"],
    updated: "2026-11-29",
    image: "/images/coaches-hero.jpg",
    parent: "jobs",
    status: "draft",
  },
  roleHighPerformance: {
    path: routes.roleHighPerformance,
    title: "High-Performance Tennis Coach Jobs in the USA",
    description:
      "High-performance tennis coaching at U.S. academies and clubs: tournament juniors, academy blocks, and the standard directors expect.",
    keywords: ["high performance tennis coach jobs", "tennis academy coach jobs"],
    updated: "2026-11-29",
    image: "/images/players-hero.jpg",
    parent: "jobs",
    status: "draft",
  },
  roleJuniorDevelopment: {
    path: routes.roleJuniorDevelopment,
    title: "Junior Development Tennis Coach Jobs in the USA",
    description:
      "Junior development tennis coaching at U.S. clubs: 10-and-under to high school, progressions, parents, and program growth.",
    keywords: ["junior tennis coach jobs", "junior development tennis coach"],
    updated: "2026-11-29",
    image: "/images/after-college-body.jpg",
    parent: "jobs",
    status: "draft",
  },
  roleAssistantDirector: {
    path: routes.roleAssistantDirector,
    title: "Assistant Tennis Director Jobs at U.S. Clubs",
    description:
      "Director-adjacent tennis roles at U.S. clubs: own a court block, mentor younger pros, run programming. How introductions work.",
    keywords: ["assistant tennis director jobs", "tennis director jobs"],
    updated: "2026-11-29",
    image: "/images/about-court.jpg",
    parent: "jobs",
    status: "draft",
  },
  stateArizona: {
    path: routes.stateArizona,
    title: "Tennis Coaching Jobs in Arizona | Clubs & Academies",
    description:
      "Tennis coaching at Arizona clubs and resorts: Phoenix Valley winter season, academies, and how Trivium introduces coaches.",
    keywords: ["tennis coaching jobs Arizona", "tennis pro jobs Phoenix", "tennis coach Scottsdale"],
    updated: "2026-11-29",
    image: "/images/clubs-hero.jpg",
    parent: "jobs",
    status: "draft",
  },
};

/*
 * Publishing guard: a live page's breadcrumb (and BreadcrumbList schema) links to its
 * parent, so a parent must never be a draft while a child is live. E.g. a guide cannot go
 * live before /guides. Fails the build instead of shipping a breadcrumb that 404s.
 */
for (const [key, page] of Object.entries(pages) as [MarketingRoute, SeoPage][]) {
  if (page.status === "live" && page.parent && pages[page.parent].status !== "live") {
    throw new Error(
      `lib/seo.ts: "${key}" is live but its parent "${page.parent}" is a draft. Publish "${page.parent}" first.`,
    );
  }
}

/** Absolute URL on the canonical origin. */
export function absoluteUrl(path: string) {
  if (path === "/" || path === "") return site.url;
  return `${site.url}${path}`;
}

/**
 * Local review of draft pages: set TRIVIUM_DRAFT_PREVIEW=1 (server-only env, never in
 * production). Drafts still render noindex and stay out of the sitemap.
 */
export function draftPreviewEnabled(): boolean {
  return process.env.TRIVIUM_DRAFT_PREVIEW === "1";
}

/** Path of a page's generated 1200×630 share image. */
export function ogImagePath(key: MarketingRoute): string {
  return `/og/${key}`;
}

/**
 * Headline printed on the share card: the meta title without the trailing brand
 * (the card already shows the Trivium Sports wordmark). Metadata copy only, no new text.
 */
export function ogHeadline(key: MarketingRoute): string {
  return pages[key].title.replace(/\s*\|\s*Trivium(?: Sports)?$/, "");
}

export function isLive(key: MarketingRoute): boolean {
  return pages[key].status === "live";
}

/** Whether a page may render at all (live, or a draft under local preview). */
export function isRenderable(key: MarketingRoute): boolean {
  return isLive(key) || draftPreviewEnabled();
}

export function pageMetadata(key: MarketingRoute): Metadata {
  const page = pages[key];
  const url = absoluteUrl(page.path);
  const indexable = isLive(key) && !(key === "jobsBoard" && !jobsBoardPublic);
  if (!isRenderable(key)) {
    return { title: { absolute: "Page not found | Trivium Sports" }, robots: { index: false, follow: false } };
  }
  return {
    // Absolute: the root "%s | Trivium Sports" template made 8 of 13 titles exceed 60
    // characters and 4 repeat the brand (SEO strategy §1.2).
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: url },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      url,
      siteName: site.name,
      title: page.title,
      description: page.description,
      locale: "en_US",
      // Per-page share card (app/og/[page]/route.tsx, task 15) instead of one shared image.
      images: [{ url: absoluteUrl(ogImagePath(key)), width: 1200, height: 630, alt: page.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: [absoluteUrl(ogImagePath(key))],
    },
  };
}
