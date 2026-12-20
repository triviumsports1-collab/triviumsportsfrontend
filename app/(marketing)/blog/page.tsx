import { BlogIndex, blogIndexMetadata } from "@/components/blog/blog-index";

export const revalidate = 3600;

export const generateMetadata = () => blogIndexMetadata(1);

export default function BlogPage() {
  return <BlogIndex page={1} />;
}
