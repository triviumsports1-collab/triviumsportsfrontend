/** Reviewer-facing wording for verification flags. A flag is a fact about how hours were recorded, never a verdict. */
export const TIME_FLAG_TEXT: Record<string, { label: string; description: string }> = {
  LOCATION_FAR: {
    label: "Away from venue",
    description: "The single location reading was further from the venue than its check radius.",
  },
  LOCATION_UNVERIFIED: {
    label: "Location not checked",
    description: "No usable location reading: the coach has not opted in, refused access, or the reading was too imprecise.",
  },
  NO_QR: { label: "No QR scan", description: "This venue asks for its QR code at clock in and none was scanned." },
  QR_INVALID: { label: "QR not recognised", description: "A QR code was scanned, but it is not this venue's current code." },
  UNSCHEDULED: { label: "No shift scheduled", description: "No scheduled shift for this coach overlaps these hours." },
  MANUAL_ENTRY: { label: "Typed in", description: "Entered by hand at a club that uses clock in / clock out." },
  LONG_SHIFT: { label: "Over 12 hours", description: "The entry is longer than 12 hours." },
  SHORT_SHIFT: { label: "Under 5 minutes", description: "The entry is shorter than 5 minutes." },
  LATE_CLOCK_OUT: { label: "Late clock out", description: "The clock was left running; the end time was entered later." },
  CLOCK_END_ADJUSTED: {
    label: "End time typed",
    description: "The coach entered a different end time than the moment they clocked out.",
  },
  TIMES_EDITED: { label: "Times edited", description: "The coach changed the clocked times by hand." },
  OFFLINE_TIME: {
    label: "Saved without signal",
    description: "The phone had no signal, so its own clock gave the time and it was sent later.",
  },
  DEVICE_CLOCK_OFF: {
    label: "Phone clock was wrong",
    description: "The phone's clock was more than 10 minutes off. The time was corrected by that difference.",
  },
  CLOSED_BY_OPS: { label: "Closed by Trivium", description: "Trivium closed a clock the coach left running." },
};

export function flagText(code: string): { label: string; description: string } {
  return TIME_FLAG_TEXT[code] ?? { label: code.replaceAll("_", " ").toLowerCase(), description: "" };
}
