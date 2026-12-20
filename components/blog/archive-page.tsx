import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { AuthorDetails } from "@/components/blog/post-article";
import { BlogHeader, Body, PageLinks, Picture, PostGrid, TopicLinks } from "@/components/blog/public-parts";
import { JsonLd } from "@/components/seo/json-ld";
import { listMetadata } from "@/lib/blog/metadata";
import { blogOpen, getArchive, listPosts, requireOpen, type ArchiveKind } from "@/lib/blog/public";
import { BLOG_PATH, pagePath, parseArchive } from "@/lib/blog/public-paths";
import { archiveGraph } from "@/lib/blog/schema";
import type { Archive } from "@/lib/blog/types";

export type ArchiveProps = { params: Promise<{ path: string[] }> };

/** Finds the archive, and sends a wrong or old form of its address to the right one. */
async function load(kind: ArchiveKind, { params }: ArchiveProps): Promise<{ archive: Archive; page: number }> {
  requireOpen(blogOpen);
  const segments = (await params).path;
  const parsed = parseArchive(segments, kind === "category" ? 2 : 1);
  const slug = parsed?.slugs.at(-1);
  if (!parsed || !slug) {
    notFound();
  }
  const archive = await getArchive(kind, slug);
  if (archive.posts === 0) {
    notFound();
  }
  const right = pagePath(archive.path, parsed.page);
  if (right !== `${BLOG_PATH}/${kind}/${segments.join("/")}`) {
    permanentRedirect(right);
  }
  return { archive, page: parsed.page };
}

function description(kind: ArchiveKind, archive: Archive, page: number): string {
  const text = archive.metaDescription || `${kind === "author" ? "Posts by" : "Tennis posts about"} ${archive.name} on the Trivium Sports blog.`;
  return page > 1 ? `${text.slice(0, 140)} Page ${page}.` : text;
}

/** Category, tag and author pages. */
export async function archiveMetadata(kind: ArchiveKind, props: ArchiveProps): Promise<Metadata> {
  const { archive, page } = await load(kind, props);
  return listMetadata({
    title: archive.seoTitle,
    description: description(kind, archive, page),
    path: pagePath(archive.path, page),
    number: page,
    index: archive.indexable,
    picture: archive.ogImage,
    feed: true,
  });
}

export async function ArchivePage({ kind, ...props }: ArchiveProps & { kind: ArchiveKind }) {
  const { archive, page } = await load(kind, props);
  const posts = await listPosts(page, { [kind]: archive.slug });
  if (posts.content.length === 0) {
    notFound();
  }
  const { author } = archive;
  const crumbs = [
    { name: "Blog", href: BLOG_PATH },
    ...(archive.parent ? [{ name: archive.parent.name, href: archive.parent.path }] : []),
    { name: archive.name, href: archive.path },
  ];
  return (
    <main>
      <JsonLd data={archiveGraph(archive, pagePath(archive.path, page), archive.seoTitle, description(kind, archive, page))} />
      <BlogHeader crumbs={crumbs} title={archive.name} intro={page === 1 ? archive.intro : null}>
        {author && page === 1 ? (
          <div className="mt-6 flex gap-4">
            {author.avatar ? (
              <Picture picture={author.avatar} sizes="6rem" className="size-24 shrink-0 rounded-full object-cover" first />
            ) : null}
            <div>
              {author.roleTitle ? <p className="font-medium text-ink">{author.roleTitle}</p> : null}
              <AuthorDetails author={author} />
            </div>
          </div>
        ) : null}
        <TopicLinks label="Subcategories" items={archive.children} />
      </BlogHeader>
      <Body>
        <PostGrid posts={posts.content} firstIsTop />
        <PageLinks page={page} size={posts.size} total={posts.totalElements} base={archive.path} />
      </Body>
    </main>
  );
}
