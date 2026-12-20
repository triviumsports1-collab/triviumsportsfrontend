import type { Metadata } from "next";
import { BlogHeader, Body, Picture } from "@/components/blog/public-parts";
import { JsonLd } from "@/components/seo/json-ld";
import { listMetadata } from "@/lib/blog/metadata";
import { galleryOpen, galleryPictures, requireOpen } from "@/lib/blog/public";
import { galleryGraph } from "@/lib/blog/schema";
import { galleryCopy } from "@/lib/content/blog";

export const revalidate = 3600;

const PATH = "/gallery";

export async function generateMetadata(): Promise<Metadata> {
  requireOpen(galleryOpen);
  const pictures = await galleryPictures();
  return listMetadata({
    title: galleryCopy.seoTitle,
    description: galleryCopy.description,
    path: PATH,
    index: pictures.length > 0,
    picture: pictures.find((picture) => picture.width >= 1200 && picture.height >= 630) ?? null,
  });
}

export default async function GalleryPage() {
  requireOpen(galleryOpen);
  const pictures = await galleryPictures();
  return (
    <main>
      <JsonLd data={galleryGraph(PATH, galleryCopy.seoTitle, galleryCopy.description, pictures)} />
      <BlogHeader crumbs={[{ name: "Gallery", href: PATH }]} title={galleryCopy.title} intro={galleryCopy.lede} />
      <Body>
        {pictures.length === 0 ? <p className="text-ink-muted">{galleryCopy.empty}</p> : null}
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pictures.map((picture, index) => (
            <li key={picture.path}>
              <figure>
                <Picture
                  picture={picture}
                  sizes="(min-width: 1024px) 23rem, (min-width: 640px) 50vw, 100vw"
                  className="aspect-[4/3] w-full rounded-2xl border border-line bg-white object-contain"
                  first={index === 0}
                />
                {picture.caption ? <figcaption className="mt-2 text-sm leading-6 text-ink-muted">{picture.caption}</figcaption> : null}
              </figure>
            </li>
          ))}
        </ul>
      </Body>
    </main>
  );
}
