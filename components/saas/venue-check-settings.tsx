"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { issueVenueScreenAction, rotateVenueQrAction, updateVenueAction } from "@/lib/saas/actions";
import type { QrRotateResult, Venue } from "@/lib/api/types";

/**
 * Optional clock-in checks for one venue. Both only add flags for the reviewer; they never stop a
 * coach from recording hours.
 * - Location check: one reading at clock in and out, compared with the venue position. Only the
 *   distance is kept.
 * - QR code: a printed code at the venue. Shown once when issued; issuing a new one retires the old.
 * - Screen: instead of a printed code, a tablet at the venue shows one that changes every 30 seconds.
 */
export function VenueCheckSettings({
  venue,
  locationFeature,
  qrFeature,
  screenFeature,
  atVenue = true,
}: {
  venue: Venue;
  locationFeature: boolean;
  qrFeature: boolean;
  screenFeature: boolean;
  /** Offer "Use my location": only for people who can stand at the venue. */
  atVenue?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [latitude, setLatitude] = useState(venue.latitude?.toString() ?? "");
  const [longitude, setLongitude] = useState(venue.longitude?.toString() ?? "");
  const [radius, setRadius] = useState(String(venue.checkRadiusM));
  const [locating, setLocating] = useState(false);
  const [qr, setQr] = useState<QrRotateResult | null>(null);
  const [screenUrl, setScreenUrl] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  /** What to do once the person agrees that the code now in use stops working. */
  const [replacing, setReplacing] = useState<{ title: string; confirm: string; run: () => Promise<void> } | null>(null);
  const codeInUse = venue.qrMode === "STATIC" || venue.qrMode === "ROTATING";

  if (!locationFeature && !qrFeature) return null;

  function readMyLocation() {
    if (!("geolocation" in navigator)) {
      setDetail("This browser cannot share a location. Enter the coordinates instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => {
        setDetail("Could not read your location. Enter the coordinates instead.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function save(patch: Parameters<typeof updateVenueAction>[1], message: string) {
    setPending(true);
    setSaved(null);
    const result = await updateVenueAction(venue.id, patch);
    setPending(false);
    if (!result.ok) {
      setDetail(result.problem?.detail ?? "Could not save");
      setFields(result.fieldErrors ?? {});
      return;
    }
    setDetail(null);
    setFields({});
    setSaved(message);
  }

  async function rotate() {
    setPending(true);
    const result = await rotateVenueQrAction(venue.id);
    setPending(false);
    if (!result.ok || !result.qr) {
      setDetail(result.problem?.detail ?? "Could not issue a QR code");
      return;
    }
    setQr(result.qr);
    setScreenUrl(null);
  }

  async function setUpScreen() {
    setPending(true);
    const result = await issueVenueScreenAction(venue.id);
    setPending(false);
    if (!result.ok || !result.screen) {
      setDetail(result.problem?.detail ?? "Could not set up the screen");
      return;
    }
    setScreenUrl(result.screen.screenUrl);
    setQr(null);
  }

  const summary = [
    venue.locationCheckEnabled ? "Location check on" : null,
    venue.qrMode === "STATIC" ? "QR check-in on" : null,
    venue.qrMode === "ROTATING" ? "Venue screen on" : null,
  ].filter(Boolean);

  return (
    <div className="w-full">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-h-11 text-sm font-medium text-ink underline underline-offset-4"
      >
        {locationFeature ? "Position and clock-in checks" : "Clock-in checks"}{summary.length > 0 ? ` · ${summary.join(" · ")}` : ""}
      </button>
      {open ? (
        <div className="mt-2 grid gap-4 rounded-xl border border-line p-4">
          <ProblemAlert detail={detail} fieldErrors={fields} />
          {saved ? <p role="status" className="text-sm">{saved}</p> : null}
          {locationFeature ? (
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={async (event) => {
                event.preventDefault();
                await save(
                  { latitude: Number(latitude), longitude: Number(longitude), checkRadiusM: Number(radius) },
                  "Position saved.",
                );
              }}
            >
              <p className="text-sm text-ink-muted sm:col-span-3">
                Venue position for the location check.{" "}
                {atVenue ? "Stand at the venue and use your location, or enter it from a map." : "Enter it from a map."}
              </p>
              <label className="text-sm font-medium">
                Latitude
                <input
                  value={latitude}
                  onChange={(event) => setLatitude(event.target.value)}
                  inputMode="decimal"
                  required
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Longitude
                <input
                  value={longitude}
                  onChange={(event) => setLongitude(event.target.value)}
                  inputMode="decimal"
                  required
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Radius (metres)
                <input
                  value={radius}
                  onChange={(event) => setRadius(event.target.value)}
                  type="number"
                  min={25}
                  max={2000}
                  required
                  className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
                />
              </label>
              <div className="flex flex-wrap gap-2 sm:col-span-3">
                {atVenue ? (
                  <button
                    type="button"
                    onClick={readMyLocation}
                    disabled={locating}
                    className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
                  >
                    {locating ? "Reading location…" : "Use my location"}
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={pending}
                  className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
                >
                  Save position
                </button>
                <button
                  type="button"
                  disabled={pending || (!venue.locationCheckEnabled && venue.latitude === null)}
                  onClick={() =>
                    save(
                      { locationCheckEnabled: !venue.locationCheckEnabled },
                      venue.locationCheckEnabled ? "Location check turned off." : "Location check turned on.",
                    )
                  }
                  className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
                >
                  {venue.locationCheckEnabled ? "Turn off location check" : "Turn on location check"}
                </button>
              </div>
            </form>
          ) : null}
          {qrFeature ? (
            <div className="grid gap-2">
              <p className="text-sm text-ink-muted">
                {venue.qrMode === "ROTATING"
                  ? "QR check-in: a tablet at the venue shows a code that changes every 30 seconds. Coaches scan it with their phone camera to clock in."
                  : "QR check-in: print the code and put it up at the venue. Coaches scan it with their phone camera to clock in."}
                {venue.qrMode !== "ROTATING" && venue.qrRotatedAt ? ` Current code issued ${new Date(venue.qrRotatedAt).toLocaleDateString("en-US")}.` : ""}
              </p>
              {qr ? (
                <div className="grid gap-2 rounded-xl border border-brand bg-canvas p-3 text-sm">
                  <p className="font-medium">New check-in link. Copy it now: it will not be shown again.</p>
                  <input
                    readOnly
                    value={qr.checkInUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    aria-label="Check-in link"
                    className="min-h-11 w-full rounded-xl border border-line bg-white px-3 font-mono text-xs"
                  />
                  {qr.qrSvg ? (
                    <div className="grid justify-items-start gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL, not an optimisable asset */}
                      <img
                        src={svgDataUrl(qr.qrSvg)}
                        alt={`Check-in QR code for ${venue.name}`}
                        width={192}
                        height={192}
                        className="h-48 w-48 rounded-lg border border-line bg-white"
                      />
                      <a
                        href={svgDataUrl(qr.qrSvg)}
                        download={`check-in-qr-${venue.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.svg`}
                        className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
                      >
                        Download QR code to print
                      </a>
                    </div>
                  ) : null}
                  <p className="text-ink-muted">
                    Print the QR code (or save the link) now. The previous code no longer works.
                  </p>
                </div>
              ) : null}
              {screenUrl ? (
                <div className="grid gap-2 rounded-xl border border-brand bg-canvas p-3 text-sm">
                  <p className="font-medium">
                    Open this link on the tablet at the venue. Copy it now: it will not be shown again.
                  </p>
                  <input
                    readOnly
                    value={screenUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    aria-label="Venue screen link"
                    className="min-h-11 w-full rounded-xl border border-line bg-white px-3 font-mono text-xs"
                  />
                  <p className="text-ink-muted">
                    The tablet needs a connection but no sign-in. Printed codes and earlier screens no longer work. Anyone
                    with the link can show the code, so keep it to the tablet.
                  </p>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    codeInUse ? setReplacing({ title: "Issue a new code?", confirm: "Issue new code", run: rotate }) : void rotate()
                  }
                  className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
                >
                  {venue.qrMode === "STATIC"
                    ? "Issue a new code"
                    : venue.qrMode === "ROTATING"
                      ? "Use a printed code instead"
                      : "Turn on QR check-in"}
                </button>
                {screenFeature ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      codeInUse ? setReplacing({ title: "Make a new screen link?", confirm: "Make new link", run: setUpScreen }) : void setUpScreen()
                    }
                    className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
                  >
                    {venue.qrMode === "ROTATING" ? "New screen link" : "Use a screen at the venue"}
                  </button>
                ) : null}
                {venue.qrMode === "STATIC" || venue.qrMode === "ROTATING" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      setReplacing({
                        title: "Turn off QR check-in?",
                        confirm: "Turn off",
                        run: () => save({ qrMode: "OFF" }, "QR check-in turned off."),
                      })
                    }
                    className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
                  >
                    Turn off QR check-in
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      {replacing ? (
        <ConfirmDialog
          eyebrow={venue.name}
          title={replacing.title}
          confirm={replacing.confirm}
          run={async () => {
            // A failure is explained in the settings behind the dialog.
            await replacing.run();
            setReplacing(null);
            return null;
          }}
          onClose={() => setReplacing(null)}
        >
          <p>The code or screen used at this venue now stops working at once.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

/** The server-made SVG as an image URL. It is only ever shown as an image, never inlined as markup. */
function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
