import { DateText, longDate, Picture, TopicLinks } from "@/components/blog/public-parts";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { BLOG_PATH } from "@/lib/blog/public-paths";
import type { AuthorView, ImageView, PublicPost } from "@/lib/blog/types";
import "./prose.css";

const TEXT_WIDTH = "(min-width: 768px) 46rem, 100vw";

function Figure({ image, sizes = TEXT_WIDTH, first }: { image: ImageView; sizes?: string; first?: boolean }) {
  return (
    <figure className="my-8">
      <Picture picture={image} sizes={sizes} first={first} className="h-auto w-full rounded-2xl" />
      {image.caption ? <figcaption className="mt-2 text-sm text-ink-muted">{image.caption}</figcaption> : null}
    </figure>
  );
}

/** Name, picture and details of a writer, under a post and on the writer's own page. */
export function AuthorDetails({ author }: { author: AuthorView }) {
  return (
    <>
      {author.credentials.length > 0 ? (
        <ul className="mt-2 list-disc pl-5 text-sm leading-6 text-ink-muted">
          {author.credentials.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {author.sameAs.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-x-4">
          {author.sameAs.map((url) => (
            <li key={url}>
              <a href={url} rel="me noopener" className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline underline-offset-4">
                {new URL(url).hostname.replace(/^www\./, "")}
                <span className="sr-only"> profile of {author.name}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** A post as readers see it. The preview uses it too, so the two cannot differ. */
export function PostArticle({ post }: { post: PublicPost }) {
  const { author } = post;
  const title = post.title || "Untitled";
  const contents = post.toc.filter((entry) => entry.level === 2);
  const updated =
    post.publishedAt && post.modifiedAt && longDate(post.modifiedAt) !== longDate(post.publishedAt) ? post.modifiedAt : null;
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header>
        <Breadcrumbs
          items={[
            { name: "Blog", href: BLOG_PATH },
            ...post.categories.map((item) => ({ name: item.name, href: item.path })),
            { name: post.seo.breadcrumbTitle || title, href: post.path },
          ]}
        />
        <h1 className="break-words text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
        {post.excerpt ? <p className="mt-4 text-lg leading-8 text-ink-muted">{post.excerpt}</p> : null}
        <p className="mt-4 text-sm leading-6 text-ink-muted">
          {author ? (
            <>
              By{" "}
              <a href={author.path} className="font-medium text-ink underline underline-offset-4">
                {author.name}
              </a>
              {author.roleTitle ? `, ${author.roleTitle}` : ""} ·{" "}
            </>
          ) : null}
          {post.publishedAt ? (
            <>
              <DateText iso={post.publishedAt} /> ·{" "}
            </>
          ) : null}
          {updated ? (
            <>
              Updated <DateText iso={updated} /> ·{" "}
            </>
          ) : null}
          {post.readingMinutes} min read
        </p>
      </header>
      {post.image ? <Figure image={post.image} first /> : null}
      {contents.length > 2 ? (
        <nav aria-label="Contents" className="my-8 rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold text-ink">In this post</h2>
          <ul className="mt-2">
            {contents.map((entry) => (
              <li key={entry.id}>
                <a href={`#${entry.id}`} className="inline-flex min-h-11 items-center text-ink underline-offset-4 hover:underline">
                  {entry.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="mt-8">
        {post.segments.map((segment, index) =>
          segment.html !== null ? (
            // Made by ContentRenderer.java from a fixed list of blocks, with all text escaped.
            <div key={index} className="post-prose" dangerouslySetInnerHTML={{ __html: segment.html }} />
          ) : (
            <div key={index} className={segment.type === "gallery" ? "grid gap-x-4 sm:grid-cols-2" : undefined}>
              {segment.images.map((image, place) => (
                <Figure
                  key={place}
                  image={image}
                  sizes={segment.type === "gallery" ? "(min-width: 768px) 23rem, (min-width: 640px) 50vw, 100vw" : undefined}
                />
              ))}
            </div>
          ),
        )}
      </div>
      <TopicLinks label="Tags" items={post.tags} />
      {author?.bio ? (
        <footer className="mt-12 flex gap-4 border-t border-line pt-6">
          {author.avatar ? (
            <Picture picture={author.avatar} alt="" sizes="4rem" className="size-16 shrink-0 rounded-full object-cover" />
          ) : null}
          <div>
            <h2 className="font-semibold text-ink">About {author.name}</h2>
            <p className="mt-2 whitespace-pre-line leading-7 text-ink-muted">{author.bio}</p>
            <AuthorDetails author={author} />
          </div>
        </footer>
      ) : null}
    </article>
  );
}
