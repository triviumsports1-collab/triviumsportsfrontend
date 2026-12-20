import { legacyAbout } from "@/lib/content/legacy";
import { faqGroups, howItWorksAudiences, jobRoles } from "@/lib/content/marketing";
import { absoluteUrl, isLive, pages, type MarketingRoute } from "@/lib/seo";
import { site } from "@/lib/site";

/*
 * Structured data, emitted as ONE @graph per page (SEO strategy §1.6):
 * Organization + WebSite + WebPage + BreadcrumbList + page-specific nodes, all
 * cross-referenced by @id. Every value mirrors copy that is visible on the site;
 * nothing here adds claims (no ratings, no salaries, no visa statements).
 */

type JsonLdNode = Record<string, unknown>;

const orgId = `${site.url}/#organization`;
const websiteId = `${site.url}/#website`;
const logoId = `${site.url}/#logo`;

function personId(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${absoluteUrl("/about")}#${slug}`;
}

const founder = legacyAbout.founders[0];

export function organizationNode(): JsonLdNode {
  return {
    "@type": ["Organization", "SportsOrganization"],
    "@id": orgId,
    name: site.name,
    url: site.url,
    // Google requires a logo of at least 112×112 px; the wordmark is 505×58, so a
    // 512×512 square version of the same wordmark is published for this purpose.
    logo: {
      "@type": "ImageObject",
      "@id": logoId,
      url: absoluteUrl("/brand/trivium-logo-square.png"),
      contentUrl: absoluteUrl("/brand/trivium-logo-square.png"),
      width: 512,
      height: 512,
      caption: site.name,
    },
    image: { "@id": logoId },
    email: site.email,
    sport: "Tennis",
    description: pages.home.description,
    areaServed: { "@type": "Country", name: "United States" },
    knowsAbout: ["tennis coaching", "tennis coach placement", "Optional Practical Training"],
    founder: founder ? { "@type": "Person", "@id": personId(founder.name), name: founder.name } : undefined,
    sameAs: [site.instagram, site.linkedin],
    contactPoint: [
      {
        "@type": "ContactPoint",
        email: site.email,
        contactType: "customer service",
        availableLanguage: ["English"],
      },
    ],
  };
}

export function websiteNode(): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": websiteId,
    url: site.url,
    name: site.name,
    publisher: { "@id": orgId },
    inLanguage: "en-US",
  };
}

export type BreadcrumbItem = { name: string; path: string };

function breadcrumbNode(pagePath: string, items: BreadcrumbItem[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    "@id": `${absoluteUrl(pagePath)}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Strips @context so standalone nodes can join a page @graph; flattens arrays. */
function graphMembers(extras: unknown[]): JsonLdNode[] {
  return extras.flat().map((node) => {
    const { "@context": _context, ...rest } = node as JsonLdNode;
    void _context;
    return rest;
  });
}

/**
 * The page's single JSON-LD document.
 * - `crumbs`: the trail after Home (same items the visible breadcrumb shows). Omit on the home page:
 *   a one-item BreadcrumbList is meaningless.
 * - `type`: WebPage subtype (AboutPage, ContactPage, CollectionPage, …).
 */
export function pageGraph(opts: {
  page: MarketingRoute;
  crumbs?: BreadcrumbItem[];
  type?: string;
  mainEntity?: { "@id": string };
  /** WebPage.reviewedBy — only pass once the reviewer has approved the attribution. */
  reviewedBy?: { "@id": string };
  extras?: unknown[];
}): JsonLdNode {
  const seo = pages[opts.page];
  const url = absoluteUrl(seo.path);
  const crumbs = opts.crumbs?.length ? [{ name: "Home", path: "/" }, ...opts.crumbs] : null;
  const webPage: JsonLdNode = {
    "@type": opts.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: seo.title,
    description: seo.description,
    isPartOf: { "@id": websiteId },
    about: { "@id": orgId },
    inLanguage: "en-US",
    dateModified: seo.updated,
    ...(seo.image
      ? { primaryImageOfPage: { "@type": "ImageObject", url: absoluteUrl(seo.image) } }
      : {}),
    ...(crumbs ? { breadcrumb: { "@id": `${url}#breadcrumb` } } : {}),
    ...(opts.mainEntity ? { mainEntity: opts.mainEntity } : {}),
    ...(opts.reviewedBy ? { reviewedBy: opts.reviewedBy } : {}),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      websiteNode(),
      webPage,
      ...(crumbs ? [breadcrumbNode(seo.path, crumbs)] : []),
      ...graphMembers(opts.extras ?? []),
    ],
  };
}

/**
 * The same single @graph as pageGraph, for pages whose title and address come from the API (blog, gallery)
 * rather than from lib/seo.ts. `crumbs` is the trail after Home, as the visible breadcrumb shows it.
 */
export function apiPageGraph(opts: {
  path: string;
  name: string;
  description: string;
  type: string;
  crumbs: BreadcrumbItem[];
  dateModified?: string | null;
  datePublished?: string | null;
  image?: JsonLdNode | null;
  mainEntity?: { "@id": string };
  extras?: unknown[];
}): JsonLdNode {
  const url = absoluteUrl(opts.path);
  const crumbs = [{ name: "Home", path: "/" }, ...opts.crumbs];
  const webPage: JsonLdNode = {
    "@type": opts.type,
    "@id": `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    isPartOf: { "@id": websiteId },
    inLanguage: "en-US",
    breadcrumb: { "@id": `${url}#breadcrumb` },
    ...(opts.datePublished ? { datePublished: opts.datePublished } : {}),
    ...(opts.dateModified ? { dateModified: opts.dateModified } : {}),
    ...(opts.image ? { primaryImageOfPage: opts.image } : {}),
    ...(opts.mainEntity ? { mainEntity: opts.mainEntity } : {}),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [organizationNode(), websiteNode(), webPage, breadcrumbNode(opts.path, crumbs), ...graphMembers(opts.extras ?? [])],
  };
}

/** Org + WebSite + the given nodes, for routes that do not use pageGraph (held /jobs/[slug]). */
export function siteGraphWith(nodes: unknown[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationNode(), websiteNode(), ...graphMembers(nodes)],
  };
}

/** Kept for callers that still need a standalone BreadcrumbList. */
export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  const last = items[items.length - 1];
  return { "@context": "https://schema.org", ...breadcrumbNode(last?.path ?? "/", items) };
}

export function faqJsonLd(items: readonly { q: string; a: string }[], path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${absoluteUrl(path)}#faq`,
    url: absoluteUrl(path),
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function allFaqItems(): { q: string; a: string }[] {
  return faqGroups.flatMap((group) => [...group.items]);
}

export function howToJsonLd() {
  return howItWorksAudiences.map((audience) => ({
    "@context": "https://schema.org",
    "@type": "HowTo",
    "@id": `${absoluteUrl(pages.howItWorks.path)}#howto-${audience.id}`,
    name: `How Trivium Sports works for ${audience.title.toLowerCase()}`,
    description: pages.howItWorks.description,
    step: audience.steps.map((text, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: `Step ${index + 1}`,
      text,
    })),
  }));
}

/**
 * A placement service Trivium provides (SEO strategy §1.6). Description is the page's
 * approved meta description; no prices, outcomes or turnaround claims.
 */
export function serviceJsonLd(opts: {
  page: MarketingRoute;
  serviceType: string;
  audience: { type: "BusinessAudience" | "PeopleAudience"; audienceType: string };
  areaServed?: JsonLdNode;
}) {
  const seo = pages[opts.page];
  return {
    "@type": "Service",
    "@id": `${absoluteUrl(seo.path)}#service`,
    name: opts.serviceType,
    serviceType: opts.serviceType,
    description: seo.description,
    url: absoluteUrl(seo.path),
    provider: { "@id": orgId },
    areaServed: opts.areaServed ?? { "@type": "Country", name: "United States" },
    audience: { "@type": opts.audience.type, audienceType: opts.audience.audienceType },
  };
}

/** Founder and advisory board exactly as listed on /about. */
export function aboutPeopleNodes(): JsonLdNode[] {
  const people = [
    ...legacyAbout.founders.map((person) => ({ person, isFounder: true })),
    ...legacyAbout.advisors.map((person) => ({ person, isFounder: false })),
  ];
  return people.map(({ person, isFounder }) => ({
    "@type": "Person",
    "@id": personId(person.name),
    name: person.name,
    jobTitle: person.role,
    description: person.body,
    image: absoluteUrl(person.photo),
    url: `${absoluteUrl("/about")}#team`,
    ...(isFounder ? { worksFor: { "@id": orgId } } : { affiliation: { "@id": orgId } }),
  }));
}

export const organizationRef = { "@id": orgId } as const;

/**
 * Occupation node for a role-type page (SEO strategy Phase 3). Describes the kind of
 * work, never an opening: no JobPosting, no salary estimate (approved stance: "No
 * invented salaries").
 */
export function occupationJsonLd(opts: {
  page: MarketingRoute;
  name: string;
  skills: readonly string[];
  qualifications: readonly string[];
}) {
  const seo = pages[opts.page];
  return {
    "@type": "Occupation",
    "@id": `${absoluteUrl(seo.path)}#occupation`,
    name: opts.name,
    description: seo.description,
    occupationLocation: [{ "@type": "Country", name: "United States" }],
    skills: opts.skills.join("; "),
    qualifications: opts.qualifications.join("; "),
  };
}

/** Reference to a team member's Person node (defined on /about). */
export function personRef(name: string) {
  return { "@id": personId(name) };
}

/**
 * Article node for a guide (SEO strategy P2.2–P2.8). `author` is included only when the
 * named person has approved the byline; otherwise the organization is the author.
 */
export function articleJsonLd(opts: {
  page: MarketingRoute;
  headline: string;
  authorName?: string;
  datePublished?: string;
}) {
  const seo = pages[opts.page];
  const url = absoluteUrl(seo.path);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: opts.headline,
    description: seo.description,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    author: opts.authorName ? personRef(opts.authorName) : { "@id": orgId },
    publisher: { "@id": orgId },
    ...(seo.image ? { image: absoluteUrl(seo.image) } : {}),
    ...(opts.datePublished ? { datePublished: opts.datePublished } : {}),
    dateModified: seo.updated,
    inLanguage: "en-US",
  };
}

/** /guides hub: ItemList of the guides it links to (live ones only, decided by the caller). */
export function guideListJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "ItemList",
    "@id": `${absoluteUrl(pages.guides.path)}#guides`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
    })),
  };
}

/** jobRoles order → its Phase 3 role page (url added to the ItemList only once live). */
export const roleTypePages: readonly MarketingRoute[] = [
  "roleClubPro",
  "roleHighPerformance",
  "roleJuniorDevelopment",
  "roleAssistantDirector",
];

export function jobRolesItemListJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${absoluteUrl(pages.jobs.path)}#role-types`,
    name: "U.S. tennis coaching role types",
    itemListElement: jobRoles.map((role, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: role.title,
      description: role.body,
      ...(roleTypePages[index] && isLive(roleTypePages[index])
        ? { url: absoluteUrl(pages[roleTypePages[index]].path) }
        : {}),
    })),
  };
}

function employmentTypeFor(roleType: string): string {
  if (roleType === "PLAYER_TRIAL" || roleType === "PLAYER_SEASON") return "TEMPORARY";
  if (roleType === "COACH_STAFF") return "CONTRACT";
  return "OTHER";
}

export function jobPostingJsonLd(job: {
  slug: string;
  title: string;
  description: string;
  city: string | null;
  state: string | null;
  publishedAt: string | null;
  applyBy: string | null;
  roleType: string;
  visaStance: string;
}) {
  const visa =
    job.visaStance === "MUST_BE_AUTHORIZED"
      ? "U.S. work authorization required."
      : job.visaStance === "OPEN_TO_DISCUSSION"
        ? "The club is open to discussing work authorization. We work with immigration counsel."
        : "";
  const description = [job.description.replace(/[#*_]/g, "").slice(0, 4000), visa].filter(Boolean).join(" ");
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description,
    identifier: job.slug,
    datePosted: job.publishedAt ?? undefined,
    validThrough: job.applyBy ?? undefined,
    // Mapped from roleType until Spring exposes a real employment-type field (strategy
    // §1.6). Never FULL_TIME without data.
    employmentType: employmentTypeFor(job.roleType),
    // Applications are submitted on this site (/jobs/[slug]/apply).
    directApply: true,
    // COUNSEL DECISION PENDING (SEO strategy §1.6): hiringOrganization is Trivium today,
    // but Trivium is not the employer. Unchanged until counsel decides.
    hiringOrganization: {
      "@type": "SportsOrganization",
      name: site.name,
      url: site.url,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.city ?? undefined,
        addressRegion: job.state ?? undefined,
        addressCountry: "US",
      },
    },
    url: absoluteUrl(`/jobs/${job.slug}`),
    qualifications: visa || undefined,
    industry: "Tennis",
  };
}
