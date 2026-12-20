import { ArchivePage, archiveMetadata, type ArchiveProps } from "@/components/blog/archive-page";

export const revalidate = 3600;

/** Made on the first visit. */
export const generateStaticParams = () => [];

export const generateMetadata = (props: ArchiveProps) => archiveMetadata("author", props);

export default function BlogAuthorPage(props: ArchiveProps) {
  return <ArchivePage kind="author" {...props} />;
}
