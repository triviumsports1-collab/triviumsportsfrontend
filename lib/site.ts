export const site = {
  name: "Trivium Sports",
  /**
   * Canonical origin. Vercel serves www and 308-redirects the bare domain to it, so every
   * canonical, sitemap URL, social card and JSON-LD id uses www (a canonical that points
   * at a redirect is a mixed signal to search engines). Change this together with the
   * Vercel domain setting, never on its own.
   */
  url: "https://www.triviumsports.com",
  email: "info@triviumsports.com",
  whatsappE164: process.env.NEXT_PUBLIC_WHATSAPP_E164 ?? "16232550858",
  whatsappDisplay: process.env.NEXT_PUBLIC_WHATSAPP_DISPLAY ?? "+1 623-255-0858",
  instagram: "https://www.instagram.com/triviumsports",
  linkedin: "https://www.linkedin.com/company/triviumsports",
} as const;

export function whatsappUrl(text = "Hi Trivium Sports") {
  return `https://wa.me/${site.whatsappE164}?text=${encodeURIComponent(text)}`;
}

export const routes = {
  home: "/",
  coaches: "/coaches",
  afterCollege: "/coaching-after-college",
  jobs: "/tennis-coaching-jobs-usa",
  players: "/players",
  clubs: "/clubs",
  howItWorks: "/how-it-works",
  about: "/about",
  faq: "/faq",
  contact: "/contact",
  /** Answers 404 until BLOG_PUBLIC_ENABLED is "true"; the menus and the footer follow the same switch. */
  blog: "/blog",
  getStarted: "/get-started",
  privacy: "/privacy",
  login: "/login",
  forgotPassword: "/forgot-password",
  dashboard: "/dashboard",
  jobsBoard: "/jobs",
  // SEO strategy Phase 1 landing pages. Built as drafts: each returns 404 and stays
  // out of the sitemap until its `status` in lib/seo.ts is set to "live" (after
  // counsel and ops sign-off). Slugs deliberately avoid the /jobs prefix.
  hireInternational: "/hire-international-tennis-coaches",
  optCoachJobs: "/opt-tennis-coach-jobs",
  seasonalRecruiting: "/seasonal-tennis-coach-recruiting",
  academyPlacement: "/us-tennis-academy-placement",
  // SEO strategy Phase 2 (authority hub). Same draft gating as Phase 1.
  // P2.6 (earnings guide) is drafted but held until ops + counsel approve;
  // P2.8 (competition planning) drafted with only the facts that could be verified.
  guides: "/guides",
  guideBecomeCoach: "/guides/how-to-become-a-tennis-coach-in-the-usa",
  guideCertifications: "/guides/tennis-coach-certifications",
  guideHireTennisPro: "/guides/how-to-hire-a-tennis-pro",
  guideJobDescription: "/guides/tennis-pro-job-description",
  guideInterviewQuestions: "/guides/tennis-coach-interview-questions",
  guideTrainingBlock: "/guides/tennis-training-block-usa",
  guideCompetitionPlanning: "/guides/tennis-competition-planning-usa",
  // P2.6: drafted, but HELD by the strategy until ops + counsel approve (see lib/content/guides.ts).
  guideEarnings: "/guides/tennis-coach-salary-usa",
  // SEO strategy Phase 3 (programmatic role + state pages), same draft gating.
  // Role pages are flat slugs; state pages nest under the /tennis-coaching-jobs-usa hub.
  // Only Arizona exists as a state page: the strategy adds a state only after a placement
  // or an active club conversation there (see lib/content/programmatic.ts plannedStates).
  roleClubPro: "/club-tennis-professional-jobs",
  roleHighPerformance: "/high-performance-tennis-coach-jobs",
  roleJuniorDevelopment: "/junior-development-tennis-coach-jobs",
  roleAssistantDirector: "/assistant-tennis-director-jobs",
  stateArizona: "/tennis-coaching-jobs-usa/arizona",
} as const;

/** Public /jobs stays unpublished until roles are posted. Patrick switches this on. */
export const jobsBoardPublic = false;

export const primaryNav = [
  { href: routes.home, label: "Home" },
  { href: routes.coaches, label: "For Coaches" },
  { href: routes.clubs, label: "For Clubs" },
  { href: routes.players, label: "For Players" },
  { href: routes.afterCollege, label: "Coaching after College" },
  // SEO strategy 1.5: FAQ had no desktop entry point (label as in mobile nav/footer).
  // The strategy also proposed "Tennis coaching jobs, USA" here, but e2e/smoke.spec.ts
  // guards that the Primary nav carries no "Jobs" link (curated agency, not a job board).
  // That hub is linked contextually instead (components/marketing/related-links.tsx).
  { href: routes.faq, label: "FAQ" },
  { href: routes.blog, label: "Blog" },
  { href: routes.about, label: "About" },
] as const;

export const mobileNav = [
  { href: routes.coaches, label: "Coaches" },
  { href: routes.afterCollege, label: "Coaching after College" },
  { href: routes.jobs, label: "Tennis coaching jobs, USA" },
  { href: routes.players, label: "Players" },
  { href: routes.clubs, label: "Clubs & academies" },
  { href: routes.howItWorks, label: "How it works" },
  { href: routes.blog, label: "Blog" },
  { href: routes.about, label: "About" },
  { href: routes.faq, label: "FAQ" },
  { href: routes.contact, label: "Contact" },
] as const;
