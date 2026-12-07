import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { isRenderable, ogHeadline, pages, type MarketingRoute } from "@/lib/seo";

/**
 * Per-page 1200×630 share cards (SEO strategy task 15). Prerendered at build time.
 * Only renderable pages get a card, so a draft page's title cannot be discovered
 * through /og/<key> before it is signed off. Text = the page's meta title (no new copy).
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return (Object.keys(pages) as MarketingRoute[])
    .filter((key) => isRenderable(key) && key !== "jobsBoard")
    .map((page) => ({ page }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const key = page as MarketingRoute;
  if (!(key in pages) || !isRenderable(key)) {
    return new Response("Not found", { status: 404 });
  }
  const logo = await readFile(path.join(process.cwd(), "public/brand/trivium-logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  const headline = ogHeadline(key);
  const urlPath = pages[key].path === "/" ? "triviumsports.com" : `triviumsports.com${pages[key].path}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0F1C16",
          padding: 72,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
        <img src={logoSrc} width={404} height={46} alt="Trivium Sports" />
        <div
          style={{
            display: "flex",
            color: "#F4F7F4",
            fontSize: headline.length > 48 ? 60 : 68,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: -1,
            maxWidth: 1000,
          }}
        >
          {headline}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 48, height: 4, background: "#5CB878" }} />
          <div style={{ color: "#A9C2B3", fontSize: 26 }}>{urlPath}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    },
  );
}
