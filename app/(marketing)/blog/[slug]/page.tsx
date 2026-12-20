import type { Metadata } from "next";
import { CommentSection } from "@/components/blog/comments";
import { PostArticle } from "@/components/blog/post-article";
import { PostGrid } from "@/components/blog/public-parts";
import { JsonLd } from "@/components/seo/json-ld";
import { postMetadata } from "@/lib/blog/metadata";
import { blogOpen, getComments, getPost, listPosts, relatedPosts, requireOpen } from "@/lib/blog/public";
import { postGraph } from "@/lib/blog/schema";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 3600;

/** The newest posts are ready before anyone asks. Older ones are made on the first visit. */
export async function generateStaticParams() {
  return blogOpen ? (await listPosts(1)).content.map(({ slug }) => ({ slug })) : [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  requireOpen(blogOpen);
  return postMetadata(await getPost((await params).slug));
}

export default async function BlogPostPage({ params }: Props) {
  requireOpen(blogOpen);
  const { slug } = await params;
  const post = await getPost(slug);
  const [related, comments] = await Promise.all([relatedPosts(slug), getComments(slug)]);
  return (
    <main>
      <JsonLd data={postGraph(post)} />
      <PostArticle post={post} />
      {comments.open ? <CommentSection slug={slug} data={comments} /> : null}
      {related.length > 0 ? (
        <section aria-labelledby="related" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
            <h2 id="related" className="text-2xl font-semibold tracking-tight text-ink">
              Related posts
            </h2>
            <div className="mt-6">
              <PostGrid posts={related.slice(0, 3)} level={3} />
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
