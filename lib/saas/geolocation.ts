import type { PositionInput } from "@/lib/saas/actions";

/**
 * One location reading, used once for a distance check. Never watched or repeated, never kept
 * in the browser.
 */
export function readPositionOnce(timeoutMs = 10000): Promise<PositionInput> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      resolve({ positionStatus: "UNAVAILABLE" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          positionStatus: "OK",
          position: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracyM: Math.round(position.coords.accuracy),
          },
        }),
      (error) =>
        resolve({
          positionStatus:
            error.code === error.PERMISSION_DENIED ? "DENIED" : error.code === error.TIMEOUT ? "TIMEOUT" : "UNAVAILABLE",
        }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
