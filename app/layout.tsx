import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import Analytics from "@/components/Analytics";
import { site } from "@/lib/site";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Google Search Console "HTML tag" verification: set GOOGLE_SITE_VERIFICATION in Vercel to
// the token Search Console gives you (server-only; the tag is emitted only when set).
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  title: {
    default: "Trivium Sports | Tennis Coaches & U.S. Clubs",
    template: "%s | Trivium Sports",
  },
  description:
    "Trivium Sports connects international tennis coaches and collegiate players with U.S. tennis clubs and academies — a clear path from the college game to coaching on American courts.",
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Trivium Sports",
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-canvas font-sans text-ink">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
