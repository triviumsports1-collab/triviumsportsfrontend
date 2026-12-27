import { PageLink } from "@/components/saas/page-link";
import { textLink } from "@/lib/ui-classes";

/** A section's heading with the way to the whole list. */
export function SectionHeading({ id, text, href, link }: { id: string; text: string; href: string; link: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="text-lg font-semibold">
        {text}
      </h2>
      <PageLink href={href} className={`inline-flex min-h-11 items-center text-sm ${textLink}`}>
        {link}
      </PageLink>
    </div>
  );
}
