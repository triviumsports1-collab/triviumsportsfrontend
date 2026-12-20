import { BLOG_PATH } from "@/lib/blog/public-paths";
import type { Archive, AuthorView, ImageView, PublicPost } from "@/lib/blog/types";
import { blogCopy } from "@/lib/content/blog";
import { apiPageGraph, organizationRef, type BreadcrumbItem } from "@/lib/schema";
import { absoluteUrl } from "@/lib/seo";
import { site } from "@/lib/site";

/*
 * Structured data for the blog and the gallery: one @graph per page, as on the rest of the site. Every value is
 * something the page shows, and the API already applied the denylist to it when the post was published.
 */

export const blogId = `${absoluteUrl(BLOG_PATH)}#blog`;

function imageNode(picture: ImageView): Record<string, unknown> {
  return {
    "@type": "ImageObject",
    url: absoluteUrl(picture.path),
    contentUrl: absoluteUrl(picture.path),
    width: picture.width,
    height: picture.height,
    ...(picture.caption ? { caption: picture.caption } : {}),
  };
}

const personId = (author: AuthorView) => `${absoluteUrl(author.path)}#person`;

function personNode(author: AuthorView): Record<string, unknown> {
  return {
    "@type": "Person",
    "@id": personId(author),
    name: author.name,
    url: absoluteUrl(author.path),
    ...(author.roleTitle ? { jobTitle: author.roleTitle } : {}),
    ...(author.bio ? { description: author.bio } : {}),
    ...(author.avatar ? { image: imageNode(author.avatar) } : {}),
    ...(author.sameAs.length > 0 ? { sameAs: author.sameAs } : {}),
    worksFor: organizationRef,
  };
}

function blogNode(): Record<string, unknown> {
  return {
    "@type": "Blog",
    "@id": blogId,
    name: blogCopy.title,
    description: blogCopy.description,
    url: absoluteUrl(BLOG_PATH),
    publisher: organizationRef,
    inLanguage: "en-US",
  };
}

/** Home is added by apiPageGraph. */
export function postCrumbs(post: PublicPost): BreadcrumbItem[] {
  return [
    { name: "Blog", path: BLOG_PATH },
    ...post.categories.map((item) => ({ name: item.name, path: item.path })),
    { name: post.seo.breadcrumbTitle || post.title || "Untitled", path: post.path },
  ];
}

/** WebPage, BlogPosting (or the type the editor chose), its writer, FAQ when the post has one, and breadcrumbs. */
export function postGraph(post: PublicPost) {
  const url = absoluteUrl(post.path);
  const picture = post.image ?? post.seo.ogImage;
  const modified = post.modifiedAt ?? post.publishedAt;
  const article = {
    "@type": post.seo.schemaType,
    "@id": `${url}#article`,
    headline: post.title || post.seo.title,
    description: post.seo.description,
    url,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    isPartOf: { "@id": blogId },
    ...(picture ? { image: imageNode(picture) } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(modified ? { dateModified: modified } : {}),
    // Parent first, so the last one is the post's own category.
    ...(post.categories.length > 0 ? { articleSection: post.categories.at(-1)!.name } : {}),
    ...(post.tags.length > 0 ? { keywords: post.tags.map((tag) => tag.name).join(", ") } : {}),
    author: post.author ? { "@id": personId(post.author) } : organizationRef,
    publisher: organizationRef,
    wordCount: post.wordCount,
    inLanguage: "en-US",
  };
  const faq =
    post.faq.length > 0
      ? {
          "@type": "FAQPage",
          "@id": `${url}#faq`,
          url,
          isPartOf: { "@id": `${url}#webpage` },
          mainEntity: post.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        }
      : null;
  return apiPageGraph({
    path: post.path,
    name: post.seo.title,
    description: post.seo.description,
    type: "WebPage",
    crumbs: postCrumbs(post),
    datePublished: post.publishedAt,
    dateModified: modified,
    image: picture ? imageNode(picture) : null,
    mainEntity: { "@id": `${url}#article` },
    extras: [blogNode(), article, ...(post.author ? [personNode(post.author)] : []), ...(faq ? [faq] : [])],
  });
}

/** /blog and its later pages. */
export function blogIndexGraph(path: string, title: string, description: string) {
  return apiPageGraph({
    path,
    name: title,
    description,
    type: "CollectionPage",
    crumbs: [{ name: "Blog", path: BLOG_PATH }],
    mainEntity: { "@id": blogId },
    extras: [blogNode()],
  });
}

/** Category, tag and author pages. A writer's page is a ProfilePage about that person. */
export function archiveGraph(archive: Archive, path: string, title: string, description: string) {
  const crumbs: BreadcrumbItem[] = [
    { name: "Blog", path: BLOG_PATH },
    ...(archive.parent ? [{ name: archive.parent.name, path: archive.parent.path }] : []),
    { name: archive.name, path: archive.path },
  ];
  const { author } = archive;
  return apiPageGraph({
    path,
    name: title,
    description,
    type: author ? "ProfilePage" : "CollectionPage",
    crumbs,
    dateModified: archive.modifiedAt,
    image: archive.ogImage ? imageNode(archive.ogImage) : null,
    ...(author ? { mainEntity: { "@id": personId(author) } } : {}),
    extras: [blogNode(), ...(author ? [personNode(author)] : [])],
  });
}

/** The gallery page: its pictures, in the order admins set. */
export function galleryGraph(path: string, title: string, description: string, pictures: ImageView[]) {
  return apiPageGraph({
    path,
    name: title,
    description,
    type: "CollectionPage",
    crumbs: [{ name: "Gallery", path }],
    ...(pictures.length > 0 ? { mainEntity: { "@id": `${absoluteUrl(path)}#gallery` } } : {}),
    extras:
      pictures.length > 0
        ? [
            {
              "@type": "ImageGallery",
              "@id": `${absoluteUrl(path)}#gallery`,
              name: title,
              url: absoluteUrl(path),
              publisher: organizationRef,
              associatedMedia: pictures.map(imageNode),
            },
          ]
        : [],
  });
}

export const feedPath = `${BLOG_PATH}/feed.xml`;
export const feedLink = { "application/rss+xml": [{ url: absoluteUrl(feedPath), title: `${site.name} blog` }] };
