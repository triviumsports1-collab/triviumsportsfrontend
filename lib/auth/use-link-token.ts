"use client";

import { useEffect, useState } from "react";

/** The secret is after '#', which browsers never send to a server. Emails sent earlier used '?token='. */
function takeToken(): string | null {
  const token =
    new URLSearchParams(window.location.hash.slice(1)).get("token") ??
    new URLSearchParams(window.location.search).get("token");
  if (token) {
    // Out of the address bar, the history and anything that reads the address later.
    window.history.replaceState(null, "", window.location.pathname);
  }
  return token;
}

/** undefined until the page has looked; null when the address holds no link secret. */
export function useLinkToken(): string | null | undefined {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      const found = takeToken();
      setToken((current) => found ?? current ?? null);
    };
    read();
    // Opening another link in the same tab only changes the part after '#', without reloading the page.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return token;
}
