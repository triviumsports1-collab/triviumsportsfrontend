import type { Metadata } from "next";
import { VenueScreen } from "@/components/saas/venue-screen";

export const metadata: Metadata = {
  title: "Venue check-in",
  description: "Check-in code for this venue.",
  robots: { index: false, follow: false },
};

/** Shown on a tablet at a venue. No sign-in: the link's key only ever shows that venue's code. */
export default function KioskPage() {
  return <VenueScreen />;
}
