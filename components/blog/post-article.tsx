import { MediaImage } from "@/components/blog/media-image";
import { BLOG_TIME_ZONE } from "@/lib/blog/format";
import type { ImageView, PublicPost } from "@/lib/blog/types";
import "./prose.css";

const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: BLOG_TIME_ZONE });

function Figure({ image }: { image: ImageView }) {
  return (
    <figure className="my-8">
      <MediaImage picture={image} alt={image.alt} className="h-auto w-full rounded-2xl" />
      {image.caption ? <figcaption className="mt-2 text-sm text-ink-muted">{image.caption}</figcaption> : null}
    </figure>
  );
}

/** A post as readers see it. */
export function PostArticle({ post }: { post: PublicPost }) {
  const contents = post.toc.filter((entry) => entry.level === 2);
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
      <header>
        {post.categories.length > 0 ? (
          <p className="text-sm font-semibold text-ink-muted">{post.categories.map((item) => item.name).join(" › ")}</p>
        ) : null}
        <h1 className="mt-2 break-words text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{post.title || "Untitled"}</h1>
        {post.excerpt ? <p className="mt-4 text-lg leading-8 text-ink-muted">{post.excerpt}</p> : null}
        <p className="mt-4 text-sm text-ink-muted">
          {[
            post.author ? `By ${post.author.name}${post.author.roleTitle ? `, ${post.author.roleTitle}` : ""}` : null,
            post.publishedAt ? day.format(new Date(post.publishedAt)) : null,
            `${post.readingMinutes} min read`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>
      {post.image ? <Figure image={post.image} /> : null}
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
                <Figure key={place} image={image} />
              ))}
            </div>
          ),
        )}
      </div>
      {post.author?.bio ? (
        <footer className="mt-12 border-t border-line pt-6">
          <h2 className="font-semibold text-ink">About {post.author.name}</h2>
          <p className="mt-2 whitespace-pre-line leading-7 text-ink-muted">{post.author.bio}</p>
        </footer>
      ) : null}
    </article>
  );
}
