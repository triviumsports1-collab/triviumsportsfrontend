import Link from "next/link";
import type { ReactNode } from "react";
import { needsFullLoad } from "@/lib/auth/access";

/** A link to a dashboard page from a server component. Pages that may ask for the location get a full page load. */
export function PageLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return needsFullLoad(href) ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
