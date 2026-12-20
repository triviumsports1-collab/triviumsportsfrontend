import { ArchivePage, archiveMetadata, type ArchiveProps } from "@/components/blog/archive-page";

export const revalidate = 3600;

/** Made on the first visit. */
export const generateStaticParams = () => [];

export const generateMetadata = (props: ArchiveProps) => archiveMetadata("category", props);

export default function BlogCategoryPage(props: ArchiveProps) {
  return <ArchivePage kind="category" {...props} />;
}
