import { ArchivePage, archiveMetadata, type ArchiveProps } from "@/components/blog/archive-page";

export const revalidate = 3600;

/** Made on the first visit. */
export const generateStaticParams = () => [];

export const generateMetadata = (props: ArchiveProps) => archiveMetadata("tag", props);

export default function BlogTagPage(props: ArchiveProps) {
  return <ArchivePage kind="tag" {...props} />;
}
