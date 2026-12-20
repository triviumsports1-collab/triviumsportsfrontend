import Image from "next/image";
import type { ImageView } from "@/lib/blog/types";

/** A library picture as it is stored. Width and height keep the page from jumping while it loads. */
export function MediaImage({
  picture,
  alt,
  className,
}: {
  picture: Pick<ImageView, "path" | "width" | "height">;
  alt: string;
  className?: string;
}) {
  return (
    <Image src={picture.path} width={picture.width} height={picture.height} alt={alt} unoptimized className={className} />
  );
}
