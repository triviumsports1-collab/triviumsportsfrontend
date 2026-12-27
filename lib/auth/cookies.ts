export const ACCESS_COOKIE = "ts_access";
export const REFRESH_COOKIE = "ts_refresh";
/** Proof of the password while waiting for the second sign-in step. Not a session. */
export const MFA_COOKIE = "ts_mfa";
/** "closed" when the person hid the dashboard sidebar. A preference, readable by the page. */
export const SIDEBAR_COOKIE = "ts_sidebar";

export function cookieSecureFromUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function accessCookieOptions(maxAgeSeconds: number, secure: boolean) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: Math.max(60, maxAgeSeconds),
  };
}

export function mfaCookieOptions(maxAgeSeconds: number, secure: boolean) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure,
    path: "/api/session",
    maxAge: maxAgeSeconds,
  };
}

export function refreshCookieOptions(secure: boolean) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  };
}
