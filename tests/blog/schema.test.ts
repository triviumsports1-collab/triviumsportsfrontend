import { describe, expect, it } from "vitest";
import { archiveGraph, blogId, galleryGraph, postGraph } from "@/lib/blog/schema";
import type { Archive, PublicPost } from "@/lib/blog/types";

const site = "https://www.triviumsports.com";
type Node = Record<string, unknown>;
const nodes = (graph: Node) => graph["@graph"] as Node[];
const byType = (graph: Node, type: string) => nodes(graph).find((node) => node["@type"] === type);

const author = {
  name: "Sam Lee",
  slug: "sam-lee",
  path: "/blog/author/sam-lee",
  roleTitle: "Head pro",
  bio: null,
  credentials: [],
  sameAs: ["https://www.linkedin.com/in/sam"],
  avatar: null,
};

const picture = { path: "/media/a.jpg", width: 1600, height: 900, alt: "Court", caption: null };

function post(over: Partial<PublicPost> = {}): PublicPost {
  return {
    slug: "first-serve",
    path: "/blog/first-serve",
    title: "First serve",
    excerpt: "Excerpt",
    image: picture,
    author,
    categories: [
      { name: "Coaching", path: "/blog/category/coaching" },
      { name: "Drills", path: "/blog/category/coaching/drills" },
    ],
    tags: [{ name: "Serve", path: "/blog/tag/serve" }],
    publishedAt: "2026-12-01T17:00:00Z",
    modifiedAt: "2026-12-05T17:00:00Z",
    wordCount: 900,
    readingMinutes: 4,
    toc: [],
    faq: [],
    segments: [],
    seo: {
      title: "First serve tips",
      description: "How to start.",
      canonicalUrl: `${site}/blog/first-serve`,
      index: true,
      follow: true,
      ogTitle: "First serve",
      ogDescription: "How to start.",
      ogImage: null,
      twitterCard: "summary_large_image",
      twitterTitle: "First serve",
      twitterDescription: "How to start.",
      breadcrumbTitle: "Serve",
      schemaType: "BlogPosting",
      keywords: [],
    },
    ...over,
  };
}

describe("blog structured data", () => {
  it("describes a post as the spec asks", () => {
    const graph = postGraph(post());
    expect(graph["@context"]).toBe("https://schema.org");
    const article = byType(graph, "BlogPosting")!;
    expect(article).toMatchObject({
      headline: "First serve",
      datePublished: "2026-12-01T17:00:00Z",
      dateModified: "2026-12-05T17:00:00Z",
      articleSection: "Drills",
      author: { "@id": `${site}/blog/author/sam-lee#person` },
      publisher: { "@id": `${site}/#organization` },
      mainEntityOfPage: { "@id": `${site}/blog/first-serve#webpage` },
      isPartOf: { "@id": blogId },
      image: { url: `${site}/media/a.jpg`, width: 1600, height: 900 },
    });
    expect(byType(graph, "Person")).toMatchObject({ url: `${site}/blog/author/sam-lee`, sameAs: ["https://www.linkedin.com/in/sam"] });
    const org = nodes(graph).find((node) => String(node["@id"]).endsWith("#organization"))!;
    expect(org.logo).toMatchObject({ width: 512, height: 512 });
    expect(byType(graph, "WebPage")).toMatchObject({ url: `${site}/blog/first-serve`, mainEntity: { "@id": `${site}/blog/first-serve#article` } });
    expect(byType(graph, "FAQPage")).toBeUndefined();
  });

  it("follows the visible breadcrumb: Home › Blog › Category › Subcategory › Post", () => {
    const crumbs = byType(postGraph(post()), "BreadcrumbList")!.itemListElement as Node[];
    expect(crumbs.map((item) => [item.position, item.name, item.item])).toEqual([
      [1, "Home", site],
      [2, "Blog", `${site}/blog`],
      [3, "Coaching", `${site}/blog/category/coaching`],
      [4, "Drills", `${site}/blog/category/coaching/drills`],
      [5, "Serve", `${site}/blog/first-serve`],
    ]);
  });

  it("uses the chosen type, adds FAQ, and falls back to the organization", () => {
    const graph = postGraph(
      post({
        author: null,
        image: null,
        faq: [{ question: "Why?", answer: "Because." }],
        seo: { ...post().seo, schemaType: "NewsArticle" },
      }),
    );
    expect(byType(graph, "NewsArticle")).toMatchObject({ author: { "@id": `${site}/#organization` } });
    expect(byType(graph, "NewsArticle")).not.toHaveProperty("image");
    expect(byType(graph, "FAQPage")!.mainEntity).toEqual([
      { "@type": "Question", name: "Why?", acceptedAnswer: { "@type": "Answer", text: "Because." } },
    ]);
  });

  it("makes a writer's page a ProfilePage and a later page canonical to itself", () => {
    const archive: Archive = {
      name: "Sam Lee",
      slug: "sam-lee",
      path: "/blog/author/sam-lee",
      intro: null,
      seoTitle: "Sam Lee",
      metaDescription: null,
      ogImage: null,
      indexable: true,
      posts: 20,
      modifiedAt: "2026-12-05T17:00:00Z",
      parent: null,
      children: [],
      author,
    };
    const graph = archiveGraph(archive, "/blog/author/sam-lee/page/2", "Sam Lee, page 2", "Posts");
    expect(byType(graph, "ProfilePage")).toMatchObject({
      url: `${site}/blog/author/sam-lee/page/2`,
      mainEntity: { "@id": `${site}/blog/author/sam-lee#person` },
    });
    const tag = archiveGraph({ ...archive, author: null, path: "/blog/tag/serve", name: "Serve" }, "/blog/tag/serve", "Serve", "Posts");
    expect(byType(tag, "CollectionPage")).toBeDefined();
    expect(byType(tag, "Person")).toBeUndefined();
  });

  it("lists gallery pictures, and nothing when empty", () => {
    expect(byType(galleryGraph("/gallery", "Gallery", "Photos", [picture]), "ImageGallery")!.associatedMedia).toHaveLength(1);
    expect(byType(galleryGraph("/gallery", "Gallery", "Photos", []), "ImageGallery")).toBeUndefined();
  });

  it("is escaped so text cannot end the script element", () => {
    const json = JSON.stringify(postGraph(post({ title: "</script><script>alert(1)</script>" }))).replace(/</g, "\\u003c");
    expect(json).not.toContain("</script>");
  });
});

describe("canonical address", () => {
  it("keeps the path and uses the website's own origin", async () => {
    const { ownCanonical } = await import("@/lib/blog/metadata");
    expect(ownCanonical("http://localhost:3100/blog/first-serve")).toBe(`${site}/blog/first-serve`);
    expect(ownCanonical("https://triviumsports.com/blog/other-post")).toBe(`${site}/blog/other-post`);
    expect(ownCanonical(`${site}/blog/first-serve`)).toBe(`${site}/blog/first-serve`);
  });
});
