import { notFound, permanentRedirect } from "next/navigation";
import { BlogIndex, blogIndexMetadata } from "@/components/blog/blog-index";
import { blogOpen, requireOpen } from "@/lib/blog/public";
import { BLOG_PATH, pageOf } from "@/lib/blog/public-paths";

type Props = { params: Promise<{ n: string }> };

export const revalidate = 3600;

/** Made on the first visit. */
export const generateStaticParams = () => [];

async function number({ params }: Props): Promise<number> {
  requireOpen(blogOpen);
  const page = pageOf((await params).n);
  if (page === null) {
    notFound();
  }
  if (page === 1) {
    permanentRedirect(BLOG_PATH);
  }
  return page;
}

export const generateMetadata = async (props: Props) => blogIndexMetadata(await number(props));

export default async function BlogLaterPage(props: Props) {
  return <BlogIndex page={await number(props)} />;
}
