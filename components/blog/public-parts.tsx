import Image from "next/image";
import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/seo/breadcrumbs";
import { BLOG_TIME_ZONE } from "@/lib/blog/format";
import { pagePath, SEARCH_PATH } from "@/lib/blog/public-paths";
import type { ImageView, PostCard } from "@/lib/blog/types";

const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: BLOG_TIME_ZONE });

export function longDate(iso: string): string {
  return day.format(new Date(iso));
}

export function DateText({ iso }: { iso: string }) {
  return <time dateTime={iso}>{longDate(iso)}</time>;
}

const pill =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand";

/** Width and height keep the page still while a picture loads; `sizes` picks a small enough file. */
export function Picture({
  picture,
  sizes,
  className,
  alt = picture.alt,
  first = false,
}: {
  picture: ImageView;
  sizes: string;
  className?: string;
  alt?: string;
  /** The largest picture at the top of the page loads before the others. */
  first?: boolean;
}) {
  return (
    <Image
      src={picture.path}
      width={picture.width}
      height={picture.height}
      alt={alt}
      sizes={sizes}
      className={className}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : undefined}
    />
  );
}

export function BlogHeader({
  crumbs,
  title,
  intro,
  children,
}: {
  crumbs: Crumb[];
  title: string;
  intro?: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-canvas-elevated">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <Breadcrumbs items={crumbs} />
        <h1 className="max-w-3xl break-words text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
        {intro ? <p className="mt-4 max-w-2xl whitespace-pre-line text-lg leading-8 text-ink-muted">{intro}</p> : null}
        {children}
      </div>
    </div>
  );
}

export function SearchForm({ q = "" }: { q?: string }) {
  return (
    <form action={SEARCH_PATH} role="search" className="mt-6 flex max-w-lg items-end gap-2">
      <label className="flex-1 text-sm font-medium text-ink">
        Search the blog
        <input
          type="search"
          name="q"
          defaultValue={q}
          required
          minLength={2}
          maxLength={80}
          className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
        />
      </label>
      <button type="submit" className={pill}>
        Search
      </button>
    </form>
  );
}

export function TopicLinks({ label, items }: { label: string; items: { name: string; path: string }[] }) {
  return items.length === 0 ? null : (
    <nav aria-label={label} className="mt-6">
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.path}>
            <a href={item.path} className={pill}>
              {item.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PostGrid({ posts, level = 2, firstIsTop = false }: { posts: PostCard[]; level?: 2 | 3; firstIsTop?: boolean }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post, index) => (
        <li
          key={post.slug}
          className="relative flex flex-col overflow-hidden rounded-3xl border border-line bg-canvas-elevated focus-within:border-brand hover:border-brand"
        >
          {post.image ? (
            <Picture
              picture={post.image}
              // The title beside it says the same.
              alt=""
              sizes="(min-width: 1024px) 23rem, (min-width: 640px) 50vw, 100vw"
              className="aspect-[1200/630] w-full object-cover"
              first={firstIsTop && index === 0}
            />
          ) : null}
          <div className="flex flex-1 flex-col p-5">
            {post.category ? <p className="text-sm font-medium text-ink-muted">{post.category.name}</p> : null}
            <Heading className="mt-1 break-words text-xl font-semibold tracking-tight text-ink">
              <a href={post.path} className="after:absolute after:inset-0">
                {post.title}
              </a>
            </Heading>
            {post.excerpt ? <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{post.excerpt}</p> : null}
            <p className="mt-4 text-sm text-ink-muted">
              <DateText iso={post.publishedAt} /> · {post.readingMinutes} min read
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Newer and older pages. Search pages pass their own `href`. */
export function PageLinks({
  page,
  size,
  total,
  base,
  href = (number) => pagePath(base, number),
}: {
  page: number;
  size: number;
  total: number;
  base: string;
  href?: (page: number) => string;
}) {
  const last = Math.ceil(total / size);
  return last <= 1 ? null : (
    <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center justify-center gap-3">
      {page > 1 ? (
        <a href={href(page - 1)} rel="prev" className={pill}>
          Newer
        </a>
      ) : null}
      <p className="text-sm text-ink-muted">
        Page {page} of {last}
      </p>
      {page < last ? (
        <a href={href(page + 1)} rel="next" className={pill}>
          Older
        </a>
      ) : null}
    </nav>
  );
}

export function Body({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">{children}</div>;
}
