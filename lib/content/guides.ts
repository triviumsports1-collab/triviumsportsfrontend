/**
 * SEO strategy Phase 2 guides (P2.2–P2.8) — DRAFT CONTENT. P2.6 (earnings) is drafted but held.
 *
 * Rendered only when the guide's `status` in lib/seo.ts is "live" (or locally with
 * TRIVIUM_DRAFT_PREVIEW=1). Until then: 404, noindex, not in the sitemap or links.
 *
 * Rules applied to every guide:
 * - All prose here is NEW draft wording and needs marketing sign-off; any guide that
 *   mentions OPT or work authorization also needs counsel review.
 * - Trivium-specific statements reuse approved copy (imported, not retyped).
 * - Facts about outside bodies (RSPA, PTR, USTA) are limited to what their official
 *   pages state, cited in `sources`, and must be re-checked on the publish date.
 * - Authorship: `author` / `reviewer` are PROPOSED. Nothing is attributed to a real
 *   person (byline, schema) until `bylineApproved` is true, i.e. that person has read
 *   and approved the guide.
 * - Guardrails enforced by scripts/phrase-denylist.js (see COMPLIANCE_TERMS there).
 *   Earnings wording uses "earnings" / "compensation" only.
 */
import { jobsLanding, playerLanding, visaDisclaimer } from "@/lib/content/landings";
import { legacyAbout, legacyClubs, legacyCoachFaqs } from "@/lib/content/legacy";
import type { MarketingRoute } from "@/lib/seo";
import { routes } from "@/lib/site";

export type GuideBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: readonly string[]; ordered?: boolean }
  | { kind: "table"; caption: string; head: readonly string[]; rows: readonly (readonly string[])[] }
  /** Copy-ready text block (job description template). */
  | { kind: "template"; label: string; text: string }
  /** Interview questions, numbered on from `start`, each with what a strong answer includes. */
  | { kind: "questions"; start: number; items: readonly { question: string; listenFor: string }[] }
  /** Files in public/downloads. */
  | { kind: "downloads"; files: readonly { file: string; label: string; detail: string }[] }
  /** One question, the email address: a club asks to be contacted about a search. */
  | { kind: "hiringHelp"; heading: string; text: string }
  /** Links to other pages; only targets that are live render. */
  | { kind: "links"; to: readonly MarketingRoute[] }
  /** Approved first-hand material (e.g. the founder's published bio). */
  | { kind: "aside"; title: string; text: string };

export type GuideSection = { id: string; heading: string; blocks: readonly GuideBlock[] };

export type TeamMember = (typeof legacyAbout.founders)[number] | (typeof legacyAbout.advisors)[number];

export type GuideContent = {
  key: MarketingRoute;
  slug: string;
  audience: "Coaches" | "Clubs" | "Players";
  /** H1 proposed in the SEO strategy (needs sign-off). */
  title: string;
  lede: string;
  author: TeamMember;
  reviewer?: TeamMember;
  /** True only after the named people have read and approved the guide. */
  bylineApproved: boolean;
  /** Set on the day the guide goes live (Article.datePublished). */
  datePublished?: string;
  sections: readonly GuideSection[];
  sources: readonly { label: string; url: string }[];
  disclaimer?: string;
  cta: { title: string; lede: string; href: string; label: string };
  related: readonly MarketingRoute[];
  beforePublishing: readonly string[];
};

const [patrick] = legacyAbout.founders;
const [juanCarlos, miguel] = legacyAbout.advisors;

const AUTHOR_SIGNOFF = "Named author and reviewer read and approve the guide, then set bylineApproved: true.";
const WORD_FLOOR = "Expand to the strategy's 1,500-word floor for guides.";
const COACH_CTA = {
  title: "Start with your tennis story.",
  lede: "Tell us when you can be on court. Your school’s DSO makes the final decision.",
  href: `${routes.getStarted}?path=coach`,
  label: "Tell us about you",
};
const CLUB_CTA = {
  title: legacyClubs.ctaTitle,
  lede: legacyClubs.ctaLede,
  href: `${routes.getStarted}?path=club`,
  label: "Request coaches",
};
const PLAYER_CTA = {
  title: "Share your goals",
  lede: "Level, dates, and whether you want a training block, an academy season, or a competition calendar.",
  href: `${routes.getStarted}?path=player`,
  label: "Share your goals",
};

const SRC = {
  rspaFaq: { label: "RSPA — FAQ", url: "https://rspa.net/faq/" },
  rspaBrand: {
    label: "RSPA — Brand FAQ (USPTA is now RSPA)",
    url: "https://members.rspa.net/USPTA/About_USPTA/Who_We_Are/RSPA%20Brand%20FAQ.aspx",
  },
  ptr: { label: "PTR — Professional Tennis Registry, certification", url: "https://ptrtennis.org/en/certification/" },
  ptrFaq: { label: "PTR — FAQ: steps, membership cost and levels", url: "https://ptrtennis.org/en/faq" },
  rspaTennis: { label: "RSPA — Tennis certification", url: "https://rspa.net/tennis-certification/" },
  rspaFees: { label: "RSPA — Membership and fee structure", url: "https://rspa.net/membership-hub/" },
  ustaPathway: { label: "USTA Coaching — Learning pathway, 2026 costs and FAQ", url: "https://www.ustacoaching.com/en/home/learning-pathway.html" },
  ustaEquivalency: {
    label: "USTA Coaching — Third-party equivalency chart (PDF)",
    url: "https://www.ustacoaching.com/content/dam/coaching/public-pages/pdfs/coaching-education-equivalency-graphic.pdf",
  },
  ustaEquivalencyApplication: {
    label: "USTA Coaching — Equivalency application",
    url: "https://www.ustacoaching.com/en/home/learning-pathway/usta-coaching-equivalency-application.html",
  },
  safePlay: { label: "USTA — Safe Play FAQs", url: "https://www.usta.com/en/home/safe-play/usta-safe-play-faqs.html" },
  opmInterviews: {
    label: "U.S. Office of Personnel Management — Structured interviews",
    url: "https://www.opm.gov/policy-data-oversight/assessment-and-selection/structured-interviews/",
  },
  eeocQuestions: {
    label: "EEOC — What shouldn't I ask when hiring?",
    url: "https://www.eeoc.gov/employers/small-business/what-shouldnt-i-ask-when-hiring",
  },
  eeocCitizenship: {
    label: "EEOC — Pre-employment inquiries and citizenship",
    url: "https://www.eeoc.gov/pre-employment-inquiries-and-citizenship",
  },
} as const;

// ── P2.2 How to become a tennis coach in the USA ─────────────────────────────────────
export const guideBecomeCoach: GuideContent = {
  key: "guideBecomeCoach",
  slug: "how-to-become-a-tennis-coach-in-the-usa",
  audience: "Coaches",
  title: "How to become a tennis coach in the USA",
  lede: "U.S. clubs hire coaches who can play to a standard, teach a full tennis day, and show up for the early court. This guide walks through the path a director will recognise: playing background, certification, first roles, and the on-court interview.",
  author: patrick,
  reviewer: miguel,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "pro-coach-instructor",
      heading: "Pro, coach, instructor: what U.S. clubs mean",
      blocks: [
        { kind: "p", text: "Job titles at U.S. clubs overlap, and they are not used the same way everywhere. Read the duties, not just the title." },
        {
          kind: "list",
          items: [
            "Tennis professional (club pro, teaching pro): runs group clinics and private lessons, organises member events, and is often the face of the program on a Saturday morning.",
            "Coach: a title clubs often use for junior, team, or high-performance work, where the same players are developed over a season.",
            "Instructor: frequently an entry-level or part-time teaching role. It is also the name of the first rung on the RSPA certification pathway.",
          ],
        },
      ],
    },
    {
      id: "playing-level",
      heading: "The playing level clubs expect",
      blocks: [
        { kind: "p", text: "There is no single national standard. Directors usually describe a range rather than a rule, and the range moves with the role." },
        {
          kind: "list",
          items: [
            "Club and junior development roles: a solid competitive background — high-school, junior tournament, or college tennis — and the patience to teach every level.",
            "High-performance roles: a stronger playing résumé, often college or professional-level competition, because you will be feeding, hitting, and building patterns with serious juniors.",
            "Every role: the ability to hit, feed, and demonstrate cleanly for an hour at a time. Directors watch this in the on-court trial.",
          ],
        },
      ],
    },
    {
      id: "certifications",
      heading: "Certifications",
      blocks: [
        { kind: "p", text: "Many club job descriptions ask for a teaching certification. In the United States the two national tennis-teaching associations are the RSPA — the Racquet Sports Professionals Association, which is the new name of the USPTA since September 17, 2024 — and the PTR (Professional Tennis Registry). The RSPA describes its pathway as Instructor, Professional, Elite, and Master." },
        { kind: "p", text: "If you will work with juniors, expect clubs to ask about USTA Safe Play approval. The USTA describes it as a three-step process: personal information, SafeSport training with acknowledgment of the Safe Play policies (an annual requirement), and a criminal background screening (required every two years)." },
        { kind: "links", to: ["guideCertifications"] },
      ],
    },
    {
      id: "first-roles",
      heading: "First roles",
      blocks: [
        { kind: "p", text: "Most coaches start with a role that puts them on court many hours a week under an experienced director." },
        {
          kind: "list",
          items: [
            "Assistant pro: clinics and privates inside an established program, with a director setting the curriculum.",
            "Junior development coach: 10-and-under and middle-school groups, where progressions and parent communication matter as much as technique.",
            "Camp and seasonal coach: a concentrated summer or winter season that builds hours and references quickly.",
          ],
        },
        { kind: "links", to: ["jobs"] },
      ],
    },
    {
      id: "teaching-range",
      heading: "Build a teaching range",
      blocks: [
        { kind: "p", text: "Directors hire for range. A coach who can run several kinds of court is easier to schedule and easier to keep." },
        {
          kind: "list",
          items: [
            "Group clinics for adults at different levels, including league players preparing for a season.",
            "Private lessons with a clear plan from the first ball.",
            "Youth progressions using red, orange, and green balls on shorter courts.",
            "High-performance drills for tournament juniors, if your playing level supports it.",
          ],
        },
      ],
    },
    {
      id: "interview",
      heading: "The club interview and on-court trial",
      blocks: [
        { kind: "p", text: "A club conversation usually has two parts: a talk with the director about schedule, programs, and expectations, and time on court where you teach while the director watches." },
        {
          kind: "list",
          ordered: true,
          items: [
            "Bring a one-page tennis résumé: where you trained and competed, who you have taught, certifications, and the dates you can start.",
            "Expect to feed, run a short drill for a small group, and give a private-lesson segment.",
            "Have two or three references who have seen you teach, not only play.",
            "Ask about the weekly court schedule, the season calendar, and who you report to.",
          ],
        },
      ],
    },
    {
      id: "international-graduates",
      heading: "If you are an international graduate",
      blocks: [
        { kind: "p", text: legacyCoachFaqs[3].a },
        { kind: "p", text: "We work with immigration counsel." },
        { kind: "links", to: ["afterCollege", "optCoachJobs"] },
      ],
    },
    {
      id: "founder",
      heading: "From scholarship athlete to coach",
      blocks: [{ kind: "aside", title: patrick.name, text: patrick.body }],
    },
  ],
  sources: [SRC.rspaFaq, SRC.rspaBrand, SRC.ptr, SRC.safePlay],
  disclaimer: visaDisclaimer,
  cta: COACH_CTA,
  related: ["guideCertifications", "afterCollege", "optCoachJobs", "coaches"],
  beforePublishing: [
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Counsel review: the guide mentions OPT and work authorization.",
    "Re-check the RSPA pathway and USTA Safe Play steps on their official pages on the publish date.",
  ],
};

// ── P2.3 Tennis coach certifications compared ────────────────────────────────────────
export const guideCertifications: GuideContent = {
  key: "guideCertifications",
  slug: "tennis-coach-certifications",
  audience: "Coaches",
  title: "PTR vs RSPA (USPTA) vs USTA: tennis coach certifications compared",
  lede: "Three organizations certify tennis coaches in the U.S.: the PTR, the RSPA (the USPTA until 2024), and now USTA Coaching. This guide compares their levels, entry costs, and workshops, and shows how USTA Coaching treats a PTR, RSPA, or ITF qualification you already hold.",
  author: miguel,
  reviewer: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "at-a-glance",
      heading: "At a glance",
      blocks: [
        {
          kind: "table",
          caption: "From each organization's official pages, checked on December 29, 2026. Fees change, so confirm them before you register.",
          head: ["", "PTR", "RSPA (formerly USPTA)", "USTA Coaching"],
          rows: [
            ["Full name", "Professional Tennis Registry", "Racquet Sports Professionals Association", "The coaching arm of the United States Tennis Association"],
            ["Levels", "Four: Level 1 to Level 4", "Four: Instructor, Professional, Elite, Master", "Development Coach badge, then Associate and Professional. Specialist is listed for 2026 and Master for 2027"],
            ["First step", "Join, then take a Level 1 workshop", "Apply, study online, then take a workshop", "Development Coach badge: six online modules and a 3.5-hour workshop"],
            ["Format", "In person or virtual", "In person or virtual", "Online modules plus workshops. Certifications include in-person work"],
            [
              "Entry cost",
              "$262 new membership. The workshop is extra",
              "$499 application and $380 annual dues (prorated) in the U.S. and Canada. International: $295 and $225",
              "Package from $49 a year. Workshops: $40 to $80 for the badge, $185 for Associate, $660 for Professional",
            ],
            ["Safe Play", "Required to certify", "A background check is part of joining", "Required before a certification"],
          ],
        },
        { kind: "p", text: "Do you need one? USTA Coaching's own answer to “Is a certification required to coach tennis?” is no, though it adds that employers often value one. Many club job descriptions ask for it." },
      ],
    },
    {
      id: "uspta-vs-ptr",
      heading: "USPTA vs PTR: the main differences",
      blocks: [
        { kind: "p", text: "The USPTA is now the RSPA, so “USPTA vs PTR” and “RSPA vs PTR” are the same question. Both are long-standing, both have four levels, and clubs commonly name both in the same job description. The practical differences are these." },
        {
          kind: "list",
          items: [
            "Sports: the RSPA certifies tennis, pickleball, padel, platform tennis, and squash under one association. The PTR certifies tennis, and runs pickleball and padel under the sister names PPR and PCR.",
            "Entry requirements: the RSPA lists a minimum age of 18 and a 4.0 player rating, and recommends 6 to 12 months of coaching experience. The PTR describes Level 1 as the entry point for coaches just starting out.",
            "Where you live: the PTR says its virtual Level 1 is available worldwide. The RSPA has a separate, lower fee for international members.",
            "Insurance: both include liability cover once you are certified. The PTR states $8 million and the RSPA $6 million. The RSPA notes that cover can differ outside the U.S.",
          ],
        },
      ],
    },
    {
      id: "rspa",
      heading: "RSPA (formerly USPTA)",
      blocks: [
        { kind: "p", text: "The RSPA became the new name of the United States Professional Tennis Association on September 17, 2024. If you were certified under the USPTA name, you do not need to re-certify: members keep their certification status and credits." },
        {
          kind: "list",
          items: [
            "Instructor (Level 1) and Professional (Level 2): the two levels for certified teaching members.",
            "Elite (Level 3): adds facility operations and management. The RSPA estimates 16 to 34 hours and lists a fee of $79, or $129 with on-court testing.",
            "Master (Level 4): needs ten years at Elite, plus 80 hours of specialty courses or 300 hours of RSPA education, and a portfolio.",
          ],
        },
        { kind: "p", text: "Certified elsewhere already? The RSPA invites you to send your current certification for review. It waives the application fee, and you pay prorated dues and take a welcome course." },
      ],
    },
    {
      id: "ptr",
      heading: "PTR (Professional Tennis Registry)",
      blocks: [
        { kind: "p", text: "The PTR was founded in 1976 and says its certification is recognized in 125 countries. Everyone starts at Level 1. The PTR's own pages use different names for some levels, so give the level number on your résumé." },
        {
          kind: "list",
          items: [
            "Level 1: coaching fundamentals, group management, and session design.",
            "Level 2: technical and tactical coaching for intermediate and competitive players, and leading programs.",
            "Level 3: high-performance player development and mentoring.",
            "Level 4: the highest designation.",
          ],
        },
        { kind: "p", text: "To certify you join, sign up for a workshop, and complete Safe Play, first aid and CPR, an online pre-course, and an online assessment. The virtual route has two four-hour video sessions and asks for a coaching video." },
      ],
    },
    {
      id: "usta-coaching",
      heading: "USTA Coaching certification",
      blocks: [
        { kind: "p", text: "USTA Coaching is the newest of the three, and its pathway is still being released. It starts with the Development Coach badge, which is not a certification. You then need Safe Play approval and a paid package, and you must be at least 18." },
        {
          kind: "list",
          items: [
            "Associate: the first formal certification. Four badges and one two-day workshop.",
            "Professional: four badges, two electives, and further workshops. USTA Coaching estimates 30 to 40 hours.",
            "Specialist and Master: listed as coming in 2026 and 2027. Check whether they are open before you plan around them.",
          ],
        },
      ],
    },
    {
      id: "existing-certification",
      heading: "Already certified? What USTA Coaching recognizes",
      blocks: [
        { kind: "p", text: "USTA Coaching publishes a chart that places PTR, RSPA, and ITF qualifications on its own pathway. For a coach who qualified outside the U.S., the ITF rows are the ones to look at." },
        {
          kind: "table",
          caption: "Highest open USTA Coaching level shown for each qualification, from its third-party equivalency chart, checked on December 29, 2026.",
          head: ["You hold", "USTA Coaching level"],
          rows: [
            ["PTR Level 1", "Associate"],
            ["PTR Level 2 or higher", "Professional"],
            ["RSPA Instructor (Level 1)", "Development Coach badge"],
            ["RSPA Professional (Level 2) or higher", "Professional"],
            ["ITF Play Tennis", "Associate"],
            ["ITF Level 1 or higher", "Professional"],
          ],
        },
        { kind: "p", text: "The chart is a guide, not a promise. You need a Rally, Pro, or Pro Plus package and Safe Play approval. Coaches certified outside the U.S. apply with their documents, and USTA Coaching asks for at least four weeks to review them. National federation certificates are not on the chart, so ask USTA Coaching how it would treat yours." },
      ],
    },
    {
      id: "safe-play",
      heading: "USTA Safe Play",
      blocks: [
        { kind: "p", text: "Safe Play is the USTA's athlete-safeguarding program. It is not a teaching qualification, and it does not replace one. If you will coach juniors, expect clubs to ask about it." },
        {
          kind: "list",
          ordered: true,
          items: [
            "Personal information.",
            "SafeSport training and acknowledgment of the Safe Play policies — annual requirements.",
            "Criminal background screening — required every two years.",
          ],
        },
        { kind: "p", text: "The screening form asks for a Social Security number, and has an option for people who do not have one. If you live outside the U.S., the USTA asks you to contact it first. Its screening program can change without notice, so confirm the current steps on its Safe Play pages." },
      ],
    },
    {
      id: "what-clubs-ask-for",
      heading: "What U.S. clubs ask for",
      blocks: [
        {
          kind: "list",
          items: [
            "A teaching certification from the RSPA or the PTR, often at the entry level for assistant roles and higher for head-pro roles.",
            "Safe Play approval for anyone who will work with juniors.",
            "Evidence you can teach: references from directors and a strong on-court trial count alongside any certificate.",
          ],
        },
      ],
    },
    {
      id: "which-first",
      heading: "Which to start with",
      blocks: [
        {
          kind: "list",
          items: [
            "Starting out in club teaching: an entry-level PTR or RSPA certification, plus Safe Play if juniors are part of the job. Ask the clubs you want to work for which one they name.",
            "Still outside the U.S.: compare the PTR's virtual Level 1 with the RSPA's international membership.",
            "Holding an ITF qualification: read the USTA Coaching chart first. You may not need to start at the beginning.",
            "Already certified with the USPTA: you hold RSPA certification now; no new exam is needed to keep it.",
            "Moving toward high-performance work: the higher levels of either pathway, and a playing and coaching record directors can check.",
          ],
        },
        { kind: "links", to: ["guideBecomeCoach", "jobs"] },
      ],
    },
  ],
  sources: [
    SRC.ptr,
    SRC.ptrFaq,
    SRC.rspaTennis,
    SRC.rspaFees,
    SRC.rspaFaq,
    SRC.rspaBrand,
    SRC.ustaPathway,
    SRC.ustaEquivalency,
    SRC.ustaEquivalencyApplication,
    SRC.safePlay,
  ],
  cta: COACH_CTA,
  related: ["guideBecomeCoach", "coaches", "jobs"],
  beforePublishing: [
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Re-check fees, levels and the equivalency chart against the linked official pages every six months, and change the dates in the two table captions.",
    "The USTA pathway page and its chart disagree on RSPA Elite at Specialist level. Leave Specialist out until it opens.",
  ],
};

// ── P2.4 How to hire a tennis pro ────────────────────────────────────────────────────
export const guideHireTennisPro: GuideContent = {
  key: "guideHireTennisPro",
  slug: "how-to-hire-a-tennis-pro",
  audience: "Clubs",
  title: "How to hire a tennis pro: a checklist for U.S. clubs",
  lede: "A good hire starts before the first résumé arrives. This checklist follows the order most directors work in: define the role, find candidates, screen, watch them teach, decide, and keep them past the first season.",
  author: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "define-the-role",
      heading: "1. Define the role",
      blocks: [
        {
          kind: "list",
          items: [
            "Programs the pro will run: adult clinics, privates, junior development, high-performance, member events.",
            "Weekly court hours and which days carry the load (early mornings, evenings, weekends).",
            "Season: year-round, summer, or winter.",
            "Who directs the curriculum and who the pro reports to.",
            "Certifications you require, and whether Safe Play approval is needed for junior work.",
          ],
        },
        { kind: "links", to: ["guideJobDescription"] },
      ],
    },
    {
      id: "find-candidates",
      heading: "2. Where clubs find tennis pros",
      blocks: [
        {
          kind: "list",
          items: [
            "Teaching-association networks: the RSPA and the PTR both serve certified tennis teachers.",
            "College tennis networks: coaches and former players finishing their degrees.",
            "Referrals from your own staff and other directors.",
            "Placement agencies, including Trivium Sports, which introduce pre-screened international and post-collegiate coaches.",
          ],
        },
      ],
    },
    {
      id: "screen",
      heading: "3. Screen before the court",
      blocks: [
        {
          kind: "list",
          items: [
            "Playing level matched to the role: higher for high-performance work.",
            "A short teaching video, or a call where the candidate walks through a lesson plan.",
            "References who have watched the candidate teach.",
            "Certifications and, for junior programs, Safe Play status.",
          ],
        },
        { kind: "links", to: ["guideCertifications"] },
      ],
    },
    {
      id: "on-court-trial",
      heading: "4. The on-court trial",
      blocks: [
        { kind: "p", text: "Watching a candidate teach tells you more than any interview answer. A simple 45-minute structure:" },
        {
          kind: "list",
          ordered: true,
          items: [
            "10 minutes: feeding and warm-up with a staff member — watch rhythm, accuracy, and energy.",
            "15 minutes: a private-lesson segment with a member or staff player at a set level.",
            "15 minutes: a small-group drill with clear organisation and safe spacing.",
            "5 minutes: debrief — ask what the candidate would change next session.",
          ],
        },
      ],
    },
    {
      id: "interview-questions",
      heading: "5. Interview questions directors use",
      blocks: [
        {
          kind: "list",
          items: [
            "Walk me through your first week with a new 3.5 adult clinic.",
            "How do you keep a 10-and-under group engaged for an hour?",
            "Tell me about a member or parent conversation that went badly, and what you did next.",
            "Which programs do you want to grow here, and how?",
            "What does your ideal weekly court schedule look like?",
          ],
        },
        { kind: "links", to: ["guideInterviewQuestions"] },
      ],
    },
    {
      id: "first-90-days",
      heading: "6. Onboarding and the first 90 days",
      blocks: [
        {
          kind: "list",
          items: [
            "Week 1: shadow the director's programs and meet the members the pro will teach most.",
            "Weeks 2–4: take over set clinics with the director observing at least once a week.",
            "Days 30–90: agree targets for privates and program numbers, and review them together.",
          ],
        },
      ],
    },
    {
      id: "retention",
      heading: "7. Keeping a pro past year one",
      blocks: [
        { kind: "p", text: "Pros stay where they can see a future: a growing private-lesson book, a program they own, and a director who gives regular feedback. Put a review in the calendar at six and twelve months." },
      ],
    },
    {
      id: "international-candidates",
      heading: "8. If the candidate is international",
      blocks: [
        { kind: "p", text: "When a placement raises an immigration question, we work with immigration counsel." },
        { kind: "links", to: ["hireInternational", "clubs"] },
      ],
    },
  ],
  sources: [SRC.rspaFaq, SRC.ptr, SRC.safePlay],
  cta: CLUB_CTA,
  related: ["guideJobDescription", "hireInternational", "clubs"],
  beforePublishing: [
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Add a director quote (with written consent) as the first-hand element.",
    "Optional: the downloadable checklist PDF named in the strategy.",
  ],
};

// ── P2.5 Tennis pro job description template ─────────────────────────────────────────
export const guideJobDescription: GuideContent = {
  key: "guideJobDescription",
  slug: "tennis-pro-job-description",
  audience: "Clubs",
  title: "Tennis pro job description template",
  lede: "Copy the template, fill in the bracketed parts, and delete what does not apply. Short variants for high-performance and junior development roles follow.",
  author: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "word-templates",
      heading: "Free Word templates",
      blocks: [
        { kind: "p", text: "Download a job description, fill in the shaded parts, and post it. No email needed." },
        {
          kind: "downloads",
          files: [
            { file: "tennis-professional-job-description.docx", label: "Tennis professional", detail: "Clinics, private lessons, junior groups, leagues, and events" },
            { file: "tennis-coach-job-description.docx", label: "Tennis coach", detail: "Junior development or high performance" },
            { file: "head-tennis-professional-job-description.docx", label: "Head tennis professional", detail: "Teaching plus leading the team" },
            { file: "director-of-tennis-job-description.docx", label: "Director of tennis", detail: "Programs, staff, budget, and courts" },
            { file: "tennis-pro-hiring-checklist.docx", label: "Hiring checklist", detail: "Seven steps, interview questions, and a scoring table for the on-court trial" },
          ],
        },
        {
          kind: "hiringHelp",
          heading: "Want help filling the role?",
          text: "Leave your email and our tennis team will contact you about your search.",
        },
      ],
    },
    {
      id: "template",
      heading: "Club tennis professional — template",
      blocks: [
        {
          kind: "template",
          label: "Copy-ready job description",
          text: `Tennis Professional — [Club name], [City, State]

About the club
[Two sentences: courts, membership, programs, and what makes your tennis culture distinct.]

The role
[Full-time / part-time / seasonal ([season dates])]. Reports to [Director of Tennis].

Responsibilities
- Teach group clinics for adult players at [levels].
- Deliver private and semi-private lessons.
- Run junior programs, including [10-and-under / middle school / high school] groups.
- Lead member events, round robins, and league preparation.
- Support program planning, scheduling, and member communication.

Qualifications
- Competitive playing background: [junior / college / professional].
- Teaching certification from the RSPA or the PTR [at level ___], or willingness to obtain one within [time frame].
- USTA Safe Play approval (required for junior programs).
- Clear communication with members, parents, and staff.
- Reliability for early mornings, evenings, and weekends.

Schedule
[Typical weekly hours and days.] [Season dates, if seasonal.]

Compensation
[State the structure your club uses, per club policy.]

How to apply
Send a tennis résumé, two teaching references, and your availability to [email].

[Your club's equal-opportunity statement.]`,
        },
      ],
    },
    {
      id: "variants",
      heading: "Variants",
      blocks: [
        {
          kind: "table",
          caption: "Swap these lines into the template for other role types",
          head: ["Role", "Replace “Responsibilities” with", "Add to “Qualifications”"],
          rows: [
            [
              "High-performance coach",
              "Plan and deliver training for tournament juniors; build individual development plans; travel to events as scheduled.",
              "College or professional-level playing record; experience coaching tournament players.",
            ],
            [
              "Junior development coach",
              "Run 10-and-under through high-school groups using red, orange, and green ball progressions; communicate with parents.",
              "Experience with youth progressions; Safe Play approval.",
            ],
            [
              "Assistant tennis director",
              "Own a court block; mentor younger pros; run programming with the director.",
              "Several seasons of club teaching; experience leading staff.",
            ],
          ],
        },
      ],
    },
    {
      id: "writing-tips",
      heading: "Writing tips",
      blocks: [
        {
          kind: "list",
          items: [
            "State the schedule honestly. Early courts and weekends are part of club tennis; candidates respect clarity.",
            "Name the certifications you require, and say whether you will support a candidate who is working toward one.",
            "Describe compensation the way your club structures it; vague postings attract fewer serious candidates.",
            "Keep it to one page.",
          ],
        },
        { kind: "links", to: ["guideHireTennisPro", "hireInternational"] },
      ],
    },
  ],
  sources: [SRC.rspaFaq, SRC.ptr, SRC.safePlay],
  cta: CLUB_CTA,
  related: ["guideHireTennisPro", "hireInternational", "clubs"],
  beforePublishing: [WORD_FLOOR, AUTHOR_SIGNOFF],
};

// ── P2.7 Planning a tennis training block in the USA ─────────────────────────────────
export const guideTrainingBlock: GuideContent = {
  key: "guideTrainingBlock",
  slug: "tennis-training-block-usa",
  audience: "Players",
  title: "Planning a tennis training block in the USA",
  lede: "A U.S. training block works when length, environment, and the tournament calendar are chosen together. This guide covers the decisions an international professional player makes before booking.",
  author: juanCarlos,
  reviewer: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "shape",
      heading: "Choose the shape of the stay",
      blocks: [
        {
          kind: "table",
          caption: "Three ways to structure time in the United States",
          head: ["Option", "What it is"],
          rows: playerLanding.compare.map((item) => [item.title, item.body]),
        },
      ],
    },
    {
      id: "length",
      heading: "How long the block should be",
      blocks: [
        {
          kind: "list",
          items: [
            "Short block: enough time to settle, train hard, and test changes in match play.",
            "Longer block: room to change technique or physical capacity and see it hold under pressure.",
            "Season: a tennis home for months, with coaches, hitting partners, and a living plan.",
          ],
        },
        { kind: "p", text: "Decide what the block must change first — a pattern, a physical marker, a ranking window — and work back to the length." },
      ],
    },
    {
      id: "academy-fit",
      heading: "Choosing an academy",
      blocks: [
        { kind: "p", text: playerLanding.help[1].body },
        {
          kind: "list",
          items: [
            "Level of the training group: you need players who push you.",
            "Coaching style and weekly load: hours on court, fitness, recovery.",
            "Surface: hard courts are the U.S. default; some regions, especially the Southeast, also have clay courts.",
            "Sparring depth: enough players at your level for match play every week.",
            "Living situation: housing, transport, and language.",
          ],
        },
      ],
    },
    {
      id: "regions",
      heading: "Regions by season",
      blocks: [
        {
          kind: "list",
          items: [
            "Winter: warm-weather regions such as Florida, Southern California, and Arizona allow outdoor training.",
            "Summer: training opens up across the country; indoor courts help in very hot or wet spells.",
          ],
        },
      ],
    },
    {
      id: "budget",
      heading: "What to budget for",
      blocks: [
        {
          kind: "list",
          items: [
            "Academy or coaching fees",
            "Housing and meals",
            "Local transport",
            "Tournament entries and travel",
            "Fitness, physio, and recovery",
            "Insurance",
          ],
        },
      ],
    },
    {
      id: "tournaments",
      heading: "Fitting the block around tournaments",
      blocks: [
        { kind: "p", text: "Place the hardest training weeks away from events you need, and finish the block with matches that test the changes. A block that ends the week before a target tournament leaves no time to recover." },
        { kind: "p", text: playerLanding.pillars[3].body },
        { kind: "p", text: "We work with immigration counsel so athletes can train and compete in the U.S." },
        { kind: "links", to: ["academyPlacement", "players"] },
      ],
    },
  ],
  sources: [],
  cta: PLAYER_CTA,
  related: ["academyPlacement", "players", "howItWorks"],
  beforePublishing: [
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Add one anonymised training-block example (with written consent) as the first-hand element.",
    "Counsel review: the guide mentions training and competing in the U.S.",
  ],
};

// ── P2.8 Planning a U.S. tennis competition calendar ─────────────────────────────────
// Only one official source could be read (World Tennis, formerly the ITF, men's tour page).
// Women's tour levels, the USTA Pro Circuit and the UTR Pro Tennis Tour could not be
// verified, so this draft states nothing about them beyond pointing to their own calendars.
export const guideCompetitionPlanning: GuideContent = {
  key: "guideCompetitionPlanning",
  slug: "tennis-competition-planning-usa",
  audience: "Players",
  title: "Planning a U.S. tennis competition calendar",
  lede: "A U.S. swing works when events are chosen against ranking goals, travel, and recovery — not stacked as a list of every tournament in the region. This guide covers how international professional players build that calendar.",
  author: juanCarlos,
  reviewer: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "entry-level-tour",
      heading: "Where U.S. events sit in the professional pathway",
      blocks: [
        {
          kind: "p",
          text: "World Tennis (formerly the ITF) describes its Men's World Tennis Tour as entry-level professional tournaments that link junior tennis to the elite levels of the men's game. Results count toward the ATP Ranking, which is how players progress to the ATP Challenger Tour and ATP Tour. The tour lists approximately 600 tournaments across 70 countries, at two prize-money levels: $15,000 and $30,000.",
        },
        {
          kind: "p",
          text: "Women's events, the USTA's own pro events, and other U.S. professional circuits publish their own calendars and entry rules. Check each official calendar for the current season before you plan around it.",
        },
      ],
    },
    {
      id: "start-from-goals",
      heading: "Start from the goal, not the list",
      blocks: [
        { kind: "p", text: playerLanding.compare[2].body },
        {
          kind: "list",
          items: [
            "Ranking window: which results you need, and by when.",
            "Match volume: how many matches you need to test changes from training.",
            "Level: events where you can win rounds, mixed with events that stretch you.",
          ],
        },
      ],
    },
    {
      id: "travel",
      heading: "Plan travel as part of the calendar",
      blocks: [
        {
          kind: "list",
          items: [
            "Group consecutive events close together to cut travel days.",
            "Allow for arrival, practice-court access, and adjusting to local conditions before the first match.",
            "Check entry and withdrawal deadlines on each event's official listing before booking travel.",
          ],
        },
      ],
    },
    {
      id: "recovery",
      heading: "Build in recovery",
      blocks: [
        {
          kind: "p",
          text: "Back-to-back weeks add up. Put recovery weeks into the plan from the start, and move them if a deep run changes the load. A calendar that leaves no room to recover turns a good swing into an injury.",
        },
      ],
    },
    {
      id: "training-base",
      heading: "Pair the swing with a training base",
      blocks: [
        { kind: "p", text: "A training base between events keeps the work going: hitting partners at your level, a coach who knows your plan, and somewhere to recover." },
        { kind: "p", text: playerLanding.pillars[3].body },
        { kind: "p", text: "We work with immigration counsel so athletes can train and compete in the U.S." },
        { kind: "links", to: ["guideTrainingBlock", "academyPlacement", "players"] },
      ],
    },
  ],
  sources: [
    { label: "World Tennis — Men's World Tennis Tour (formerly ITF World Tennis Tour)", url: "https://www.world.tennis/en/tours/mens-world-tennis-tour/" },
  ],
  cta: PLAYER_CTA,
  related: ["guideTrainingBlock", "academyPlacement", "players"],
  beforePublishing: [
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Verify against official calendars at publish time (strategy P2.8): women's World Tennis Tour levels, USTA pro events, and the UTR Pro Tennis Tour. Their official pages could not be read automatically, so this draft says nothing specific about them.",
    "The meta description promises 'ITF and UTR Pro events, swings by region'. Add verified regional/seasonal calendar guidance and UTR coverage, or revise the description before publishing.",
    "Re-check the men's tour figures (approx. 600 tournaments, 70 countries, $15,000 / $30,000 levels) on world.tennis on the publish date.",
    "Counsel review: the guide mentions training and competing in the U.S.",
  ],
};

// ── P2.6 What shapes tennis coach earnings in the USA — HELD ─────────────────────────
// Strategy: hold until ops and counsel approve; use only the words "earnings" and
// "compensation" (see COMPLIANCE/TERMS in scripts/phrase-denylist.js) and never state
// Trivium-specific figures (approved stance: "No invented salaries").
// This draft therefore contains NO figures: it explains the components of earnings,
// frames specifics as questions to ask a club, and cites BLS by link only.
export const guideEarnings: GuideContent = {
  key: "guideEarnings",
  slug: "tennis-coach-salary-usa",
  audience: "Coaches",
  title: "What shapes tennis coach earnings in the USA",
  lede: "There is no single number for what a tennis coach earns in the United States. Earnings depend on how a club structures compensation, how many hours the season offers, and the role you hold. This guide explains those parts and the questions to ask before you accept a role.",
  author: patrick,
  bylineApproved: false,
  datePublished: "2026-11-30",
  sections: [
    {
      id: "components",
      heading: "The parts that make up earnings",
      blocks: [
        {
          kind: "list",
          items: [
            "Private and semi-private lessons: often the largest variable part, and dependent on how full your lesson book is.",
            "Group clinics and programs: adult clinics, junior programs, and camps you lead.",
            "Seasonal hours: the length and intensity of the season at that club.",
            "Role level: assistant pro, head pro, high-performance coach, or director-adjacent roles carry different responsibilities.",
            "Region and club type: private clubs, resorts, public facilities, and academies are organised differently.",
          ],
        },
      ],
    },
    {
      id: "questions",
      heading: "Questions to ask a club about compensation",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            "How are private lessons compensated, and who sets lesson prices?",
            "Which clinics and programs will I run, and how is that time compensated?",
            "How many court hours can I realistically expect each week, in season and out of season?",
            "Is the role year-round or seasonal, and what happens between seasons?",
            "Are housing, certification fees, or equipment supported?",
            "When is the first review, and what would change compensation after it?",
          ],
        },
        { kind: "p", text: "Get the answers in writing before you start. A clear structure on day one avoids misunderstandings in the busy season." },
      ],
    },
    {
      id: "growing-earnings",
      heading: "What tends to grow earnings over time",
      blocks: [
        {
          kind: "list",
          items: [
            "A full private-lesson book built through member relationships.",
            "Owning a program — a junior pathway, a league team, or a camp.",
            "Higher certification levels and a longer record at the same club.",
          ],
        },
        { kind: "links", to: ["guideCertifications", "guideBecomeCoach"] },
      ],
    },
    {
      id: "national-data",
      heading: "National data",
      blocks: [
        {
          kind: "p",
          text: "The U.S. Bureau of Labor Statistics publishes national information on the broader occupation of coaches and scouts (SOC 27-2022) in its Occupational Outlook Handbook. It covers all sports, not tennis alone, so treat it as context rather than a tennis benchmark.",
        },
      ],
    },
    {
      id: "trivium",
      heading: "How Trivium approaches compensation",
      blocks: [
        // Approved /tennis-coaching-jobs-usa pillar copy, imported verbatim.
        { kind: "p", text: jobsLanding.pillars[3].body },
        { kind: "links", to: ["jobs", "coaches"] },
      ],
    },
  ],
  sources: [
    {
      label: "U.S. Bureau of Labor Statistics — Occupational Outlook Handbook: Coaches and Scouts",
      url: "https://www.bls.gov/ooh/entertainment-and-sports/coaches-and-scouts.htm",
    },
  ],
  cta: COACH_CTA,
  related: ["guideCertifications", "guideBecomeCoach", "jobs"],
  beforePublishing: [
    "HELD by the strategy (P2.6): requires ops AND counsel approval before publishing.",
    WORD_FLOOR,
    AUTHOR_SIGNOFF,
    "Ops to confirm the compensation questions reflect how partner clubs actually structure roles.",
    "Do not add figures unless counsel approves them and they are cited to a public source with a date.",
  ],
};

// ── P3.3 Tennis coach interview questions ─────────────────────────────────────────────
export const guideInterviewQuestions: GuideContent = {
  key: "guideInterviewQuestions",
  slug: "tennis-coach-interview-questions",
  audience: "Clubs",
  title: "Tennis coach interview questions, and what a strong answer sounds like",
  lede: "Twenty questions for hiring a tennis coach, pro, or director, each with the points to listen for. Coaches preparing for a club interview can use the same list, and there is a section for you near the end.",
  author: patrick,
  bylineApproved: false,
  sections: [
    {
      id: "how-to-use",
      heading: "How to use these questions",
      blocks: [
        { kind: "p", text: "Pick six to eight questions that match the role. That is enough for a 45-minute conversation with time left for the candidate's own questions." },
        {
          kind: "list",
          items: [
            "Ask every candidate the same questions in the same order.",
            "Score each answer on the same scale before you discuss it with anyone else.",
            "Ask for a real example. “Tell me about a time” gives you more than “What would you do?”",
            "Follow the talk with time on court. A good answer about teaching still has to be seen.",
          ],
        },
        { kind: "p", text: "The first two points are what the U.S. Office of Personnel Management calls a structured interview: the same questions, in the same order, rated on the same scale." },
      ],
    },
    {
      id: "teaching",
      heading: "Questions about teaching",
      blocks: [
        {
          kind: "questions",
          start: 1,
          items: [
            { question: "Walk me through your first week with a new 3.5 adult clinic.", listenFor: "Checking the players' level first, one theme per session, plenty of hitting, and learning names." },
            { question: "How do you keep a 10-and-under group engaged for an hour?", listenFor: "Short activities, the right ball and court size, games with a purpose, and very little standing in line." },
            { question: "A player has taken lessons for months and is not improving. What do you do?", listenFor: "Looks at their own teaching first, changes one thing at a time, and agrees on a goal with the player." },
            { question: "Your clinic has six players, and one is much stronger than the rest. How do you run it?", listenFor: "Different targets inside the same drill, rotating partners, and nobody left out." },
            { question: "How do you decide what to correct and what to leave alone?", listenFor: "One priority at a time, tied to what the player wants, with a reason they can explain simply." },
          ],
        },
      ],
    },
    {
      id: "members-and-parents",
      heading: "Questions about members and parents",
      blocks: [
        {
          kind: "questions",
          start: 6,
          items: [
            { question: "Tell me about a member or parent conversation that went badly. What did you do next?", listenFor: "A real example, their own part in it, and how they followed up." },
            { question: "A parent thinks their child belongs in a higher group. You disagree. What do you say?", listenFor: "Listens first, explains the criteria for the group, and gives the family a clear next step." },
            { question: "How do you get to know members in your first month?", listenFor: "Being present outside lessons, learning names, and joining social play and events." },
            { question: "A member asks you to do something against club rules. How do you handle it?", listenFor: "Stays polite, keeps to the rule, and tells the director." },
          ],
        },
      ],
    },
    {
      id: "programs-and-schedule",
      heading: "Questions about programs and the schedule",
      blocks: [
        {
          kind: "questions",
          start: 10,
          items: [
            { question: "Which programs would you like to grow here, and how?", listenFor: "Has looked at your programs, starts with one idea, and says how they would measure it." },
            { question: "What does your ideal weekly court schedule look like?", listenFor: "Honest limits, and a match with your early, evening, and weekend hours." },
            { question: "It starts raining ten minutes before a full clinic. What happens next?", listenFor: "A ready indoor or off-court plan, and quick, clear messages to players." },
            { question: "How do you fill a clinic that has only two sign-ups?", listenFor: "Personal invitations, a word with past players, and a check on whether the time or level is wrong." },
          ],
        },
      ],
    },
    {
      id: "safety-and-teamwork",
      heading: "Questions about safety and teamwork",
      blocks: [
        {
          kind: "questions",
          start: 14,
          items: [
            { question: "How do you keep a junior group safe on and around the court?", listenFor: "Spacing, loose balls, heat and water, pick-up rules, and never being alone out of sight with a child." },
            { question: "What would you do if something about a child's safety worried you?", listenFor: "Reports it promptly through the proper channels and does not try to investigate alone." },
            { question: "Tell me about a time you disagreed with a director or another coach.", listenFor: "Raised it privately, kept to the decision in front of members, and stayed respectful." },
          ],
        },
        { kind: "p", text: "For junior roles, ask about USTA Safe Play status too. The USTA requires the training every year and a new background screening every two years." },
      ],
    },
    {
      id: "head-pro-and-director",
      heading: "Extra questions for a head pro or director of tennis",
      blocks: [
        {
          kind: "questions",
          start: 17,
          items: [
            { question: "What would you do in your first 90 days as our director?", listenFor: "Listens and watches before changing anything, then sets two or three clear priorities." },
            { question: "How do you help a new coach on your team improve?", listenFor: "Watches them teach regularly, gives specific feedback, and sets goals together." },
            { question: "Tell me about a program you started or rebuilt. What were the results?", listenFor: "Real numbers, what did not work, and credit to the team." },
            { question: "How do you plan a season's budget and court time?", listenFor: "Starts from last season's numbers and balances member play, lessons, and events." },
          ],
        },
      ],
    },
    {
      id: "scoring",
      heading: "A simple way to score answers",
      blocks: [
        {
          kind: "table",
          caption: "Five-point scale for interview answers",
          head: ["Score", "What it means"],
          rows: [
            ["1", "No real answer, or one that worries you"],
            ["2", "General statements with no example"],
            ["3", "A clear example that fits the question"],
            ["4", "A clear example, the reasons behind it, and the result"],
            ["5", "All of that, plus what they learned and how it fits your club"],
          ],
        },
        { kind: "p", text: "The free hiring checklist in Word has a scoring table for the on-court trial. You will find it with our job description templates." },
        { kind: "links", to: ["guideJobDescription", "guideHireTennisPro"] },
      ],
    },
    {
      id: "what-not-to-ask",
      heading: "Questions to leave out",
      blocks: [
        { kind: "p", text: "Keep every question about the job. The U.S. Equal Employment Opportunity Commission (EEOC) recommends that employers avoid asking applicants about personal characteristics protected by law, such as race, color, religion, sex, national origin, or age. Its examples include:" },
        {
          kind: "list",
          items: [
            "Which church do you attend?",
            "What languages do you speak at home?",
            "Are you pregnant, or planning to have children within the next year?",
          ],
        },
        { kind: "p", text: "The EEOC also says most employers should not ask whether an applicant is a U.S. citizen before making a job offer. Friendly small talk can drift into these areas, so tell everyone on your interview panel. State and local rules can go further." },
      ],
    },
    {
      id: "for-coaches",
      heading: "If you are the coach being interviewed",
      blocks: [
        {
          kind: "list",
          items: [
            "Prepare four real stories: a player you helped improve, a group you managed, a hard conversation, and a mistake you learned from. Most questions here fit one of them.",
            "Tell each story in order: the situation, what you did, and what happened.",
            "Look at the club's programs beforehand and bring one idea, not ten.",
            "Bring a lesson plan you can teach on the spot, and expect to go on court.",
            "Ask your own questions: the weekly court hours, who you report to, what a good first season looks like, and how feedback is given.",
          ],
        },
        { kind: "links", to: ["guideBecomeCoach", "guideCertifications"] },
      ],
    },
  ],
  sources: [SRC.opmInterviews, SRC.eeocQuestions, SRC.eeocCitizenship, SRC.safePlay],
  disclaimer: "This guide is general information, not legal advice. Check your own process with a qualified adviser.",
  cta: CLUB_CTA,
  related: ["guideHireTennisPro", "guideJobDescription", "clubs"],
  beforePublishing: [
    "Site owner approves the full text, meta title and description.",
    AUTHOR_SIGNOFF,
    "Counsel looks at “Questions to leave out”.",
    "Set datePublished here, and updated and status in lib/seo.ts.",
  ],
};

export const guides: readonly GuideContent[] = [
  guideBecomeCoach,
  guideCertifications,
  guideHireTennisPro,
  guideJobDescription,
  guideInterviewQuestions,
  guideEarnings,
  guideTrainingBlock,
  guideCompetitionPlanning,
];

export function guideBySlug(slug: string): GuideContent | undefined {
  return guides.find((guide) => guide.slug === slug);
}

/** /guides hub (P2.1): one-line intro, then guides and Phase 1 pages grouped by audience. */
export const guidesHub = {
  title: "Guides for tennis coaches, players and U.S. clubs",
  lede: "Practical guides on becoming a tennis coach in the USA, certifications, hiring a tennis pro, and planning a U.S. training block.",
  groups: [
    { audience: "Coaches", pages: ["optCoachJobs", "afterCollege"] },
    { audience: "Clubs", pages: ["hireInternational", "seasonalRecruiting"] },
    { audience: "Players", pages: ["academyPlacement"] },
  ] as const satisfies readonly { audience: GuideContent["audience"]; pages: readonly MarketingRoute[] }[],
  beforePublishing: [
    "Publish at least one guide first; the hub lists only live guides.",
    "Marketing sign-off on the hub H1, meta title and description.",
  ],
};
