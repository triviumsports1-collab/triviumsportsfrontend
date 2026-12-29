"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useSyncExternalStore } from "react";
import { GA_MEASUREMENT_ID, gaInitScript, isMeasuredHost, isMeasuredPath } from "@/lib/analytics/gtag";

const subscribe = () => () => {};
const onMeasuredHost = () => isMeasuredHost(window.location.hostname);
const onServer = () => false;

/**
 * Google Analytics 4, for visitors of the public pages on the live site only. Mounted once, in app/layout.tsx.
 *
 * Only the browser knows the real host name, so the server and the first client render give nothing and hydration matches.
 */
export default function Analytics() {
  const measuredHost = useSyncExternalStore(subscribe, onMeasuredHost, onServer);
  const pathname = usePathname();

  if (!GA_MEASUREMENT_ID || !measuredHost || !isMeasuredPath(pathname)) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {gaInitScript(GA_MEASUREMENT_ID)}
      </Script>
    </>
  );
}
