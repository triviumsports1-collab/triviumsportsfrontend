"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const CONFIRM_EVERY_MS = 3_000;
const CONFIRM_FOR_MS = 60_000;
const WAIT_EVERY_MS = 30_000;

/**
 * Keeps an invoice page current while a payment is under way. After coming back from the payment page it looks
 * every few seconds for a minute; otherwise every half minute, and only while the page is on screen. This does not
 * count as using the page, so it never keeps a session open.
 */
export function PaymentRefresher({ confirming }: { confirming: boolean }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const started = Date.now();
    let last = started;
    const look = () => {
      last = Date.now();
      router.refresh();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const quick = confirming && Date.now() - started < CONFIRM_FOR_MS;
      if (confirming && !quick) setSlow(true);
      if (quick || Date.now() - last >= WAIT_EVERY_MS) look();
    }, CONFIRM_EVERY_MS);
    window.addEventListener("focus", look);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", look);
    };
  }, [router, confirming]);

  if (!confirming) return null;
  return (
    <p role="status" className="rounded-2xl border border-line bg-white px-4 py-3 text-sm">
      {slow
        ? "This is taking longer than usual. You can leave this page: we will email you when the payment is confirmed. Please do not pay again."
        : "Confirming your payment…"}
    </p>
  );
}
