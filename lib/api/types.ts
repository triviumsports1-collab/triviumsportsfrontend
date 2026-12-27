import type { Role } from "@/lib/auth/roles";

export type Me = {
  publicId: string;
  email: string;
  role: Role;
  status: string;
  emailVerified: boolean;
  mfaRequired: boolean;
  /** Held back until two-step sign-in is set up: only /dashboard/security works. */
  mfaPending?: boolean;
  /** Server feature flags (coach time). Missing keys mean off. */
  features?: MeFeatures;
  /** Clubs this person belongs to and what they may do there. Empty for Trivium staff. */
  memberships?: Membership[];
};

/** Mirrors the API's own club checks, so the dashboard only offers tools that will work (RBAC-02). */
export type Membership = {
  organizationId: string;
  organizationName: string;
  slug: string;
  memberRole: "CLUB_ADMIN" | "CLUB_STAFF";
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED";
  /** Run the club: shifts, venues, hours approval, hiring and people. */
  manage: boolean;
  /** See and generate the club's invoices. */
  billing: boolean;
};

export type MeFeatures = {
  timeRequirePlacement?: boolean;
  timeTimedEntries?: boolean;
  timeRequireVerifiedOrg?: boolean;
  /** Clock in / clock out (per pilot club; see CoachVenue.clockEnabled). */
  timeClock?: boolean;
  timeLocationCheck?: boolean;
  timeQr?: boolean;
  /** A screen at the venue showing a changing QR code. */
  timeVenueScreen?: boolean;
  /** Clock events saved on the phone without signal. */
  timeOfflineClock?: boolean;
  billingCreditNotes?: boolean;
  /** AI text drafts for ops. */
  aiDrafts?: boolean;
  /** Withdraw, dispute and the ops review queue. */
  timeReviewWorkflow?: boolean;
  /** Sent-back hours carry a question the coach answers when resubmitting. */
  timeQueries?: boolean;
  /** Rates, pay periods, the pay ledger and coach earnings. */
  payLedger?: boolean;
  /** Payout batches, reconciliation and coach payment status. */
  payPayouts?: boolean;
  /** Inviting clubs, their staff and coaches by email. */
  invitations?: boolean;
  /** Blog: own drafts; every post, categories and authors; comments; pictures, gallery and access. */
  blogWrite?: boolean;
  blogEdit?: boolean;
  blogModerate?: boolean;
  blogAdmin?: boolean;
  /** Pause, change, move and placement timelines. */
  placementWorkflow?: boolean;
  /** Rate cards for placements. */
  rateCards?: boolean;
  /** Compliance records (background check, safeguarding, certification, tax, contract) for readiness gates. */
  readinessRecords?: boolean;
  /** Clubs pay invoices online. */
  paymentsOnline?: boolean;
  /** Finance records payments made outside the system, with a method and a reference. */
  paymentsManual?: boolean;
  /** Finance pays coaches through the payout provider (test provider only for now). */
  payoutsOnline?: boolean;
};

export type PaymentMethod = "CARD" | "ACH_DEBIT" | "BANK_TRANSFER" | "CHEQUE" | "CASH" | "OTHER";
export type PaymentChannel = "ONLINE" | "OFFLINE";
export type PaymentStatus =
  | "CREATED"
  | "OPEN"
  | "CLOSING"
  | "PROCESSING"
  | "AWAITING_APPROVAL"
  | "SUCCEEDED"
  | "EXPIRED"
  | "FAILED"
  | "REJECTED"
  | "RETURNED"
  | "VOIDED";

/** The latest payment of an invoice, as the club sees it. */
export type ClubPayment = {
  channel: PaymentChannel;
  method: PaymentMethod | null;
  status: PaymentStatus;
  amountMinor: number;
  refundedMinor: number;
  currency: string;
  reference: string | null;
  paidOn: string | null;
  settledAt: string | null;
};

/** A payment of an invoice, as finance sees it. */
export type InvoicePayment = ClubPayment & {
  id: string;
  note: string | null;
  reversalReason: string | null;
  createdAt: string;
  recordedByMe: boolean;
};

/** Approved hours of one club that are not on an invoice yet. */
export type ReadyToInvoice = {
  organizationId: string;
  organizationName: string;
  entries: number;
  minutes: number;
  firstDay: string;
  lastDay: string;
};

export type PaymentProblem = {
  id: string;
  kind: "DUPLICATE" | "AMOUNT_MISMATCH" | "UNMATCHED" | "REFUND" | "DISPUTE";
  open: boolean;
  amountMinor: number | null;
  currency: string | null;
  providerPaymentId: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  organizationName: string | null;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
};

export type PaymentProblems = {
  problems: PaymentProblem[];
  failedEvents: { id: string; type: string; error: string | null; attempts: number; receivedAt: string }[];
};

/** A club venue with its IANA time zone. */
export type Venue = {
  id: string;
  organizationId: string;
  name: string;
  addressText: string | null;
  timeZone: string;
  latitude: number | null;
  longitude: number | null;
  checkRadiusM: number;
  active: boolean;
  /** Ask clocking coaches for one location reading (needs coordinates). */
  locationCheckEnabled?: boolean;
  qrMode?: "OFF" | "STATIC" | "ROTATING";
  qrRotatedAt?: string | null;
};

/** The link to open on a venue's screen. Shown once. */
export type VenueScreenLink = { locationId: string; screenUrl: string; issuedAt: string };

export type AiDraft = {
  id: string;
  kind: "ENTRY_SUMMARY" | "DISPUTE_REPLY" | "CLUB_DIGEST";
  status: "DRAFT" | "ACCEPTED" | "DISCARDED";
  text: string;
};

export type InvoiceDeliveryStatus = "NOT_NEEDED" | "PENDING" | "SENDING" | "SYNCED" | "FAILED";

/** An invoice of any club, for finance. */
export type FinanceInvoice = {
  id: string;
  organizationId: string;
  organizationName: string;
  status: "DRAFT" | "ISSUED" | "PAID" | "PAST_DUE" | "VOID";
  currency: string;
  totalCents: number;
  creditedCents: number;
  periodStart: string;
  periodEnd: string;
  issuedAt: string | null;
  deliveryStatus: InvoiceDeliveryStatus;
  deliveryError: string | null;
  invoiceNumber: string | null;
  dueOn: string | null;
  /** What is still owed: the total less credits, and zero once paid or voided. */
  balanceCents: number;
  /** The payment that counts, or the last attempt. */
  payment: InvoicePayment | null;
};

export type CreditNote = {
  id: string;
  invoiceId: string;
  organizationId: string;
  organizationName: string;
  amountCents: number;
  currency: string;
  reason: string;
  status: "REQUESTED" | "APPROVED" | "REJECTED";
  requestedAt: string;
  requestedByMe: boolean;
  decidedAt: string | null;
  decisionNote: string | null;
};

/** A freshly issued venue QR code. Shown once. */
export type QrRotateResult = {
  locationId: string;
  token: string;
  checkInUrl: string;
  /** The check-in link as an SVG QR code, made by the server. */
  qrSvg: string;
  rotatedAt: string;
};

/** A venue a coach may log hours at, for one of their placements (`GET /api/v1/me/locations`). */
export type CoachVenue = {
  placementId: string;
  organizationId: string;
  locationId: string;
  name: string;
  timeZone: string;
  clockEnabled?: boolean;
  locationCheck?: boolean;
  qrRequired?: boolean;
};

export type ClockSessionStatus = "OPEN" | "NEEDS_CLOCK_OUT" | "CLOSED" | "ABANDONED";

/** A coach's clock (`/api/v1/me/clock/*`). No location data. */
export type ClockSession = {
  id: string;
  organizationId: string;
  placementId: string;
  locationId: string;
  locationName: string | null;
  shiftId: string | null;
  startedAt: string;
  endedAt: string | null;
  timeZone: string;
  status: ClockSessionStatus;
  timesheetId: string | null;
  version: number;
  flags: string[];
};

export type LocationConsent = {
  granted: boolean;
  policyVersion: string | null;
  grantedAt: string | null;
  currentPolicyVersion: string;
};

/** One item in the ops time queue (`GET /api/v1/ops/time/exceptions`). */
export type TimeException = {
  kind: "DISPUTED" | "OVERDUE" | "FLAGGED" | "OPEN_CLOCK" | "WAITING" | "AWAITING_ANSWER" | "APPROVED";
  timesheetId: string | null;
  clockSessionId: string | null;
  organizationId: string;
  organizationName: string | null;
  coachUserId: string;
  coachDisplayName: string | null;
  status: string;
  flags: string[];
  since: string | null;
  version: number | null;
  /** The hours themselves. Null for a clock left running. */
  entry: Timesheet | null;
};

/** Verification detail for ops. Metres only; coordinates are never stored. */
export type VerificationCheckResult = {
  id: string;
  kind: "SCHEDULE" | "LOCATION_IN" | "LOCATION_OUT" | "QR_IN" | "DEVICE_TIME";
  result: "PASS" | "FAIL" | "SKIPPED" | "UNAVAILABLE" | "DECLINED";
  distanceM: number | null;
  accuracyM: number | null;
  detailCode: string | null;
  createdAt: string;
};

export type BulkApproveResult = {
  approved: number;
  failed: number;
  results: { id: string; ok: boolean; status: string | null; version: number | null; error: string | null }[];
};

export type Organization = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  state: string | null;
  verificationStatus?: string;
  defaultTimeZone?: string | null;
};

export type JobPosting = {
  id: string;
  organizationId: string;
  slug: string;
  title: string;
  description: string;
  sport: string | null;
  roleType: "PLAYER_TRIAL" | "PLAYER_SEASON" | "COACH_STAFF" | "OTHER" | string;
  city: string | null;
  state: string | null;
  remoteFlag: boolean;
  compensationNotes: string | null;
  visaStance: string;
  startsOn: string | null;
  applyBy: string | null;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | string;
  publishedAt: string | null;
  metadata: Record<string, unknown> | null;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
};

export type OpsPlacement = {
  id: string;
  organizationId: string;
  organizationName: string | null;
  coachUserId: string;
  coachDisplayName: string | null;
  coachEmail: string | null;
  jobId: string | null;
  status: string;
  startsOn: string | null;
  endsOn: string | null;
  state?: PlacementState | null;
  roleCode?: string | null;
  roleLabel?: string | null;
  venues?: PlacementVenue[];
  pausedFrom?: string | null;
  pausedUntil?: string | null;
  /** Staff-only notes. */
  notes?: string | null;
  source?: "MANUAL" | "INVITATION" | "TRANSFER" | "BULK" | "LEGACY" | null;
  replacesPlacementId?: string | null;
  /** Send back as If-Match when changing the placement. */
  rowVersion?: number;
};

/** Derived from status, dates and pauses; never stored. */
export type PlacementState = "SCHEDULED" | "ACTIVE" | "PAUSED" | "ENDING" | "ENDED";

export type PlacementVenue = { id: string; name: string };

export type ShiftHandling = "CANCEL" | "REASSIGN" | "MOVE" | "KEEP";

export type PlacementTimelineEntry = {
  id: string;
  placementId: string;
  action:
    | "CREATED"
    | "EDITED"
    | "PAUSED"
    | "RESUMED"
    | "ENDED"
    | "TRANSFERRED_OUT"
    | "TRANSFERRED_IN"
    | "GATE_OVERRIDDEN"
    | "RATE_CHANGED"
    | "BACKFILLED";
  effectiveOn: string | null;
  at: string;
  /** "Trivium Sports" for clubs and coaches; the staff member for Trivium staff. */
  actor?: string | null;
  /** Staff only. */
  reason?: string | null;
  details?: Record<string, unknown> | null;
};

/** What a pause, end or move would touch (`GET /api/v1/placements/{id}/impact`). No money. */
export type PlacementImpact = {
  action: string;
  effectiveOn: string;
  futureShifts: { id: string; startsAt: string; endsAt: string; venueName: string | null; day: string }[];
  openEntries: PlacementImpactEntry[];
  settledEntries: PlacementImpactEntry[];
  openClockSession: boolean;
  unpaidEntries: number;
  blockedReason?: string | null;
};

export type PlacementImpactEntry = { id: string; workDate: string; minutes: number; status: string };

export type Placement = {
  id: string;
  organizationId: string;
  /** Present on the coach's own placements (`GET /api/v1/me/placements`). */
  organizationName?: string | null;
  coachUserId: string;
  /** On club views; null until the coach sets a profile name. */
  coachDisplayName?: string | null;
  /** Only for people who see the club's invoices; never for club staff or coaches. */
  billRate?: number;
  payRate?: number;
  currency?: string;
  startsOn?: string | null;
  endsOn?: string | null;
  status?: "ACTIVE" | "ENDED";
  state?: PlacementState | null;
  roleLabel?: string | null;
  venues?: PlacementVenue[];
  pausedFrom?: string | null;
  pausedUntil?: string | null;
};

export type Timesheet = {
  id: string;
  organizationId: string;
  placementId: string | null;
  coachUserId: string;
  shiftId: string | null;
  periodStart: string;
  periodEnd: string;
  minutesWorked: number;
  notes: string | null;
  rejectionReason: string | null;
  status: TimesheetStatus;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  /** Coach display name, included on club and ops views when the coach has a profile. */
  coachDisplayName?: string | null;
  /** LEGACY_PERIOD rows have dates and minutes only; MANUAL/CLOCK rows have exact times. */
  entryKind?: "LEGACY_PERIOD" | "MANUAL" | "CLOCK";
  locationId?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  breakMinutes?: number;
  timeZone?: string | null;
  workDate?: string | null;
  version?: number;
  /** Verification flags for the reviewer. Facts, never a block. */
  flags?: string[];
  reviewMode?: "CLUB" | "ON_BEHALF" | null;
  reviewNote?: string | null;
  disputeReason?: string | null;
  clockSessionId?: string | null;
  /** Questions and answers, oldest first. Null while queries are switched off. */
  reviewThread?: ReviewEvent[] | null;
  /** Who acts next on a question. Null when the usual review applies or queries are off. */
  turn?: "COACH" | "CLUB" | "TRIVIUM" | null;
  /** Trivium's question to the club is still open. */
  triviumAsks?: boolean;
};

export type QueryCategory = "WRONG_TIME" | "LOCATION" | "BREAK" | "NO_SHIFT" | "MISSING_NOTES" | "OTHER";

/** A question or an answer about an hour entry, with the entry as it stood then. */
export type ReviewEvent = {
  round: number;
  kind: "QUERY" | "REPLY";
  category: QueryCategory | null;
  message: string;
  side: "CLUB" | "TRIVIUM" | "COACH";
  createdAt: string;
  periodStart: string;
  periodEnd: string;
  minutesWorked: number;
  startedAt: string | null;
  endedAt: string | null;
  breakMinutes: number;
  timeZone: string | null;
  notes: string | null;
};

export type TimesheetStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "LOCKED"
  | "DISPUTED"
  | "WITHDRAWN";

export type Shift = {
  id: string;
  organizationId: string;
  placementId?: string | null;
  coachUserId: string;
  location: string | null;
  activityType: string | null;
  startsAt: string;
  endsAt: string;
  status: "SCHEDULED" | "CANCELLED";
  locationId?: string | null;
  /** Null until the coach sets a profile name. */
  coachDisplayName?: string | null;
  venueName?: string | null;
  /** IANA zone to show the times in: the venue's, else the club's; null when neither is set. */
  timeZone?: string | null;
};

/** A coach a club may pick for a shift: placed with the club, or applied to its jobs. Email is masked. */
export type ClubCoachOption = {
  userId: string;
  displayName: string | null;
  email: string | null;
  placementId: string | null;
  placementStartsOn: string | null;
  placementEndsOn: string | null;
  placed: boolean;
  applied: boolean;
};

/** A coach for Trivium staff pickers. */
export type CoachOption = {
  userId: string;
  displayName: string | null;
  email: string;
  status: "ACTIVE" | "DISABLED";
  activeClubs: string[];
};

/** A placement for staff pickers. No rates. */
export type PlacementOption = {
  id: string;
  organizationId: string;
  organizationName: string | null;
  startsOn: string | null;
  endsOn: string | null;
  status: "ACTIVE" | "ENDED" | string;
};

/** An hours entry for the adjustment picker. No money. */
export type EntryOption = {
  id: string;
  workDate: string | null;
  organizationId: string;
  organizationName: string | null;
  placementId: string | null;
  minutes: number;
  status: TimesheetStatus;
};

export type Invoice = {
  id: string;
  organizationId: string;
  status: "DRAFT" | "ISSUED" | "PAID" | "PAST_DUE" | "VOID";
  currency: string;
  totalCents: number;
  periodStart: string;
  periodEnd: string;
  /** One line per entry of approved hours. */
  lines?: { id: string; timesheetId: string; minutesWorked: number; billCentsPerHour: number; amountCents: number }[];
  /** Approved hours left off this invoice because they are not linked to a placement of this club. */
  skippedTimesheetIds?: string[];
  deliveryStatus?: InvoiceDeliveryStatus;
  /** Approved credits. The total above never changes. */
  creditedCents?: number;
  credits?: { id: string; amountCents: number; reason: string; creditedAt: string }[];
  invoiceNumber: string | null;
  dueOn: string | null;
  issuedAt: string | null;
  /** What is still owed: the total less credits, and zero once paid or voided. */
  balanceCents: number;
  payment: ClubPayment | null;
};

export type VisaPathway = "F_1" | "OPT" | "O_1" | "P_1";

export type OpsSummary = {
  activeJobs: number;
  totalPlacements: number;
  pendingTimesheets: number;
  complianceAlerts: number;
  newLeads: number;
  disclaimer: string;
};

export type OpsLead = {
  id: string;
  audience: "COACH" | "CLUB" | "PLAYER" | "CONTACT" | string;
  slug: string;
  status: "NEW" | "REVIEWING" | "CLOSED" | string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
  payload: Record<string, unknown>;
  /** False when the stored answers cannot be decrypted. An older API does not send it. */
  readable?: boolean;
};

export type ApplicationStage =
  | "APPLIED"
  | "PHONE_SCREEN"
  | "INTERVIEW"
  | "BACKGROUND_CHECK"
  | "OFFER"
  | "HIRED"
  | "REJECTED"
  | "WITHDRAWN";

export type OpsApplication = {
  id: string;
  jobId: string;
  jobTitle: string;
  organizationId: string | null;
  organizationName: string;
  applicantUserId: string | null;
  displayName: string | null;
  email: string | null;
  status: string;
  createdAt: string;
};

export type PipelineApplication = {
  id: string;
  jobId: string;
  jobTitle: string;
  organizationId: string | null;
  organizationName: string;
  applicantUserId: string | null;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  status: ApplicationStage | string;
  averageScore: number | null;
  createdAt: string;
};

/** Applicants that match, with the number of matches in every stage and the jobs that have applicants. */
export type PipelineSearch = PageResponse<PipelineApplication> & {
  stageCounts: Partial<Record<ApplicationStage, number>>;
  jobs: { id: string; title: string; organizationId: string }[];
};

export type PipelineStageEvent = {
  id: string;
  fromStatus: ApplicationStage | string | null;
  toStatus: ApplicationStage | string;
  actorUserId: string | null;
  /** "Trivium Sports" for staff when a club is reading; otherwise the person's email. */
  actorName?: string | null;
  createdAt: string;
};

export type PipelineNote = {
  id: string;
  authorUserId: string;
  authorName?: string | null;
  body: string;
  createdAt: string;
};

export type PipelineRating = {
  id: string;
  raterUserId: string;
  raterName?: string | null;
  score: number;
  updatedAt: string;
};

export type PipelineApplicationDetail = PipelineApplication & {
  experience: string | null;
  coverLetter: string | null;
  resumeDownloadUrl: string | null;
  resumeExpiresAt: string | null;
  history: PipelineStageEvent[];
  notes: PipelineNote[];
  ratings: PipelineRating[];
};

export type OpsVisaRow = {
  userId: string;
  email: string;
  currentStatus: VisaPathway | null;
  targetPathway: VisaPathway | null;
  workAuthorizedNow: boolean;
  statusExpiresOn: string | null;
  eadExpiresOn: string | null;
  passportExpiresOn: string | null;
  alert: boolean;
  disclaimer: string;
};

/** ADMIN, STAFF and BILLING join a club; COACH joins without one. */
export type InvitationAccess = "ADMIN" | "STAFF" | "BILLING" | "COACH";

export type Invitation = {
  id: string;
  access: InvitationAccess;
  organizationId: string | null;
  organizationName: string | null;
  /** Null once erased, 90 days after the invitation ended. */
  email: string | null;
  name: string | null;
  status: InvitationStatus;
  canSendAgain: boolean;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
  lastSentAt: string | null;
  acceptedAt: string | null;
  /** Trivium staff only: the coach account made on accept. */
  acceptedUserId?: string | null;
  /** Trivium staff only: the coach invitation's default placement. No rates. */
  placementDefault?: PlacementDefaultSummary | null;
};

export type PlacementDefaultSummary = {
  organizationId: string;
  organizationName: string | null;
  roleLabel: string | null;
  startsOn: string | null;
  state: "PENDING" | "APPLIED" | "NEEDS_REVIEW" | "DROPPED";
  droppedReason: "EXPIRED" | "REVOKED" | "CLEARED" | "NOT_APPLIED" | "NEEDS_REVIEW" | null;
  placementId: string | null;
};

/** What a placement form sends: one club, its venues (none = every venue), role, dates and rates. */
export type PlacementTerms = {
  organizationId: string;
  locationIds: string[];
  roleCode?: string;
  startsOn?: string;
  endsOn?: string;
  /** Optional while rate cards are on: the cards decide, a typed value asks Finance for other rates. */
  billCentsPerHour?: number;
  payCentsPerHour?: number;
  /** Why the typed rates differ from the cards. */
  rateReason?: string;
  notes?: string;
};

export type RoleOption = { code: string; label: string };

export type VenueOption = { id: string; name: string; timeZone: string };

/** An active coach with no current or upcoming placement. Computed, never stored. */
export type TalentPoolEntry = {
  coachUserId: string;
  displayName: string | null;
  email: string;
  waitingSince: string;
  daysWaiting: number;
  sources: ("INVITATION" | "APPLICATION" | "CLUB_MEMBER" | "PAST_PLACEMENT")[];
  memberOf: { id: string; name: string }[];
  lastClubName: string | null;
  defaultNotApplied: boolean;
  /** The coach's own readiness checks; null while the workflow is off. */
  readiness: ReadinessStatus | null;
  blockingChecks: string[];
  /** A default placement waits in Needs review. */
  needsReview: boolean;
};

export type ReadinessStatus = "PASS" | "WARN" | "BLOCK";

/** One readiness check (staff only). UNKNOWN: nothing recorded to check yet. */
export type ReadinessCheck = {
  check: string;
  label: string;
  result: ReadinessStatus | "UNKNOWN";
  detail: string | null;
  expiresOn: string | null;
  overridable: boolean;
};

export type ReadinessReport = {
  coachUserId: string;
  status: ReadinessStatus;
  blocking: string[];
  checks: ReadinessCheck[];
};

/** Go ahead despite blocking checks: which ones, and why (10 characters or more). */
export type GateOverride = { checks: string[]; reason: string };

/** A default placement a readiness check stopped when the coach accepted. No rates. */
export type PlacementRequest = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  coachEmail: string | null;
  organizationId: string;
  clubName: string;
  roleLabel: string | null;
  startsOn: string;
  endsOn: string | null;
  state: "AWAITING_READINESS" | "APPROVED" | "CANCELLED";
  checksAtRequest: string[];
  readiness: ReadinessReport | null;
  invitationId: string | null;
  requestedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
  placementId: string | null;
};

/** A required check that failed while the coach is placed; `held` once the grace period is over. */
export type ReadinessFlag = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  check: string;
  checkLabel: string;
  problem: string;
  flaggedOn: string;
  graceUntil: string;
  held: boolean;
};

export type BulkPlacementResult = {
  dryRun: boolean;
  placed: number;
  refused: number;
  results: {
    coachUserId: string;
    outcome: "PLACED" | "WOULD_PLACE" | "REFUSED" | "AWAITING_RATE_APPROVAL" | "WOULD_REQUEST_RATES";
    placementId: string | null;
    problem: string | null;
  }[];
};

export type InvitationStatus =
  | "AWAITING_APPROVAL"
  | "SENDING"
  | "SENT"
  | "NOT_SENT"
  | "EXPIRED"
  | "ACCEPTED"
  | "CANCELLED";

export type StaffAccess = "TRIVIUM_OPS" | "TRIVIUM_FINANCE" | "PLATFORM_ADMIN" | "SUPER_ADMIN";

export type InviteEmailStatus = "SENT" | "DISABLED" | "FAILED";

/**
 * What the API answers when an invitation is made, approved or its link regenerated. The only place the link is
 * ever shown: it is not stored, so it cannot be fetched again later.
 */
export type InvitationLink = {
  invitationId: string;
  /** Null while a staff invitation waits for a second approval. */
  inviteUrl: string | null;
  expiresAt: string;
  emailStatus: InviteEmailStatus | null;
  email: string | null;
  name: string | null;
  access: InvitationAccess | StaffAccess;
  organizationName: string | null;
  status: InvitationStatus;
};

export type StaffAccount = {
  id: string;
  email: string;
  role: Role;
  status: "ACTIVE" | "DISABLED";
  /** The reader's own account. */
  you: boolean;
  canDisable: boolean;
  createdAt: string;
};

export type StaffInvitation = {
  id: string;
  access: StaffAccess;
  /** Null once erased, 90 days after the invitation ended. */
  email: string | null;
  name: string | null;
  status: InvitationStatus;
  /** It waits for approval and someone else asked for it. */
  canApprove: boolean;
  canSendAgain: boolean;
  invitedBy: string | null;
  approvedBy: string | null;
  withoutApproval: "BOOTSTRAP" | "ONLY_SUPER_ADMIN" | null;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
};

export type ClubPerson = {
  userId: string;
  email: string;
  role: Role;
  memberRole: "CLUB_ADMIN" | "CLUB_STAFF";
  active: boolean;
  removable: boolean;
};

export type OpsDirectory = {
  coaches: Array<{
    id: string;
    email: string;
    displayName: string | null;
    role: Role;
    status: string;
    createdAt: string;
  }>;
  clubs: Array<{
    id: string;
    name: string;
    slug: string;
    city: string | null;
    state: string | null;
    verificationStatus: string;
    contactEmail: string | null;
  }>;
};

export type VisaSnapshot = {
  userId: string;
  currentStatus: VisaPathway | null;
  targetPathway: VisaPathway | null;
  workAuthorizedNow: boolean;
  counselEngaged: boolean;
  shareWithClubs: boolean;
  statusStartsOn: string | null;
  statusExpiresOn: string | null;
  eadExpiresOn: string | null;
  passportExpiresOn: string | null;
  petitionStage: string | null;
  notes: string | null;
  disclaimer: string;
};

export type JsonSchema = {
  type?: string;
  title?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  enum?: Array<string | number>;
  format?: string;
  default?: string | number | boolean;
  minimum?: number;
  maxLength?: number;
  /** The names of the questions in the order they are asked. See lib/forms/questions.ts. */
  "x-order"?: string[];
};

export type FormDefinition = {
  id: string;
  slug: string;
  version: number;
  status: "DRAFT" | "PUBLISHED" | "RETIRED";
  schemaJson: JsonSchema;
  updatedAt?: string;
};

export type PayrollRun = {
  id: string;
  invoiceId: string;
  organizationId: string;
  status: "PENDING" | "PROCESSED" | "FAILED";
  liveMoneyEnabled: boolean;
  totalPayCents: number;
  currency: string;
};

export type MfaStatus = {
  available: boolean;
  required: boolean;
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
};

export type MfaSetup = { secret: string; qrSvg: string };

export type AuthSessionBody = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  role: Role;
  publicId: string;
};

// ---------------------------------------------------------------- pay ledger (Phase 3)

/** One effective-dated rate. Finance only; never sent to ops, clubs or coaches. */
export type PlacementRate = {
  id: string;
  placementId: string;
  effectiveFrom: string;
  payMinorPerHour: number;
  billMinorPerHour: number;
  currency: string;
  reason: string;
  createdAt: string;
  current: boolean;
};

/** A total in one currency. Totals in different currencies are never added together. */
export type CurrencyTotal = {
  currency: string;
  minutes: number;
  amountMinor: number;
  entries: number;
};

/** One thing that happened to a finance record (`GET /api/v1/finance/history`), oldest first. Finance only. */
export type FinanceHistoryEntry = {
  recordId: string;
  at: string;
  action: string;
  /** Email of the Trivium person; null for clubs, coaches and the system. */
  actor: string | null;
  actorKind: "STAFF" | "CLUB" | "COACH" | "SYSTEM";
  byMe: boolean;
  reason: string | null;
};
export type FinanceRecordKind =
  | "PAY_PERIOD"
  | "PAY_ADJUSTMENT"
  | "PAYOUT_BATCH"
  | "PAYOUT_LINE"
  | "INVOICE"
  | "PAYMENT"
  | "CREDIT_NOTE"
  | "PAYMENT_EXCEPTION";

export type PayPeriodStatus = "OPEN" | "CLOSED" | "LOCKED";

export type PayPeriod = {
  id: string;
  startsOn: string;
  endsOn: string;
  status: PayPeriodStatus;
  timeZone: string;
  submitCutoff: string;
  closesAt: string;
  closedAt: string | null;
  lockedAt: string | null;
  totals: CurrencyTotal[];
};

export type LedgerEntryType = "EARNING" | "REVERSAL" | "ADJUSTMENT" | "CONVERSION_OUT" | "CONVERSION_IN";
export type AdjustmentKind = "MINUTES" | "RATE" | "AMOUNT";

export type LedgerEntry = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  placementId: string | null;
  organizationId: string;
  timesheetId: string | null;
  workDate: string | null;
  payPeriodId: string;
  entryType: LedgerEntryType;
  source: "REVIEW" | "MANUAL" | "LEGACY";
  adjustmentKind: AdjustmentKind | null;
  minutes: number;
  rateMinorPerHour: number | null;
  currency: string;
  amountMinor: number;
  late: boolean;
  reason: string | null;
  createdAt: string;
};

export type PayAdjustment = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  placementId: string;
  organizationId: string;
  timesheetId: string | null;
  kind: AdjustmentKind;
  newMinutes: number | null;
  newRateMinorPerHour: number | null;
  minutes: number;
  rateMinorPerHour: number | null;
  /** Null for ops when it would reveal the pay rate. */
  amountMinor: number | null;
  currency: string;
  reason: string;
  status: "PROPOSED" | "APPROVED" | "REJECTED";
  proposedByUserId: string;
  proposedAt: string;
  decidedByUserId: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  ledgerEntryId: string | null;
  version: number;
  proposedByMe: boolean;
  /** Finance only: set when Trivium pays for the correction itself. Missing from an older backend. */
  clubCheck?: { kind: "ABOVE_CLUB_RATE" | "NOT_BILLED"; payAfterMinor: number; clubPaysMinor: number } | null;
};

/** A coach's gross earnings from the ledger (`GET /api/v1/me/earnings`). No bill rate, no margin. */
export type CoachEarnings = {
  totals: CurrencyTotal[];
  periods: { id: string; startsOn: string; endsOn: string; status: PayPeriodStatus }[];
  lines: {
    id: string;
    entryType: LedgerEntryType;
    adjustmentKind: AdjustmentKind | null;
    timesheetId: string | null;
    clubName: string | null;
    workDate: string | null;
    payPeriodId: string | null;
    minutes: number;
    payRateMinorPerHour: number | null;
    currency: string;
    amountMinor: number;
    late: boolean;
    legacy: boolean;
    reason: string | null;
    createdAt: string;
  }[];
  /** Payments from approved batches, newest first. Failed and returned amounts are still owed. */
  payouts: {
    id: string;
    periodStartsOn: string;
    periodEndsOn: string;
    currency: string;
    amountMinor: number;
    state: "PROCESSING" | "PAID" | "FAILED" | "RETURNED";
    paidAt: string | null;
    method: PaymentMethod | null;
    reference: string | null;
    /** Marked as paid by mistake: nothing was sent. */
    voided: boolean;
  }[];
};

export type PayoutBatchStatus = "CALCULATED" | "APPROVED" | "EXPORTED" | "PAID" | "PARTIALLY_PAID" | "CANCELLED";
export type PayoutLineStatus = "PENDING" | "PAID" | "FAILED" | "RETURNED" | "CANCELLED";

/** A coach balance below zero: neither paid nor deducted until finance decides. */
export type HeldBalance = {
  coachUserId: string;
  coachName: string | null;
  currency: string;
  amountMinor: number;
};

export type PayoutLine = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  minutes: number;
  amountMinor: number;
  deductionsMinor: number;
  status: PayoutLineStatus;
  externalReference: string | null;
  paidAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  method: PaymentMethod | null;
  channel: PaymentChannel | null;
  note: string | null;
  onlineUnderWay: boolean;
  voided: boolean;
};

/** One payout calculation (`/api/v1/payout-batches`). `lines` and `held` are empty in lists. */
/** Coach pay in a batch for work the club has not paid for. A warning: it never blocks the batch. */
export type UnpaidClubWork = {
  totalMinor: number;
  clubs: {
    clubName: string;
    payMinor: number;
    /** Everything this club owes on open invoices. */
    owedMinor: number;
    overLimit: boolean;
    items: {
      state: "UNPAID" | "OVERDUE" | "NOT_INVOICED" | "NOT_BILLED";
      invoiceNumber: string | null;
      dueOn: string | null;
      payMinor: number;
    }[];
  }[];
};

export type PayoutBatch = {
  id: string;
  payPeriodId: string;
  periodStartsOn: string;
  periodEndsOn: string;
  currency: string;
  runNo: number;
  status: PayoutBatchStatus;
  totalMinor: number;
  lineCount: number;
  pendingCount: number;
  calculatedAt: string;
  calculatedByMe: boolean;
  approvedAt: string | null;
  approvedByMe: boolean;
  exportedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  lines: PayoutLine[];
  held: HeldBalance[];
  /** Null in lists; missing from an older backend. */
  unpaidClubWork?: UnpaidClubWork | null;
};

/** A period's hours, ledger, payouts and billing side by side (`GET /api/v1/finance/reconciliation`). */
export type Reconciliation = {
  payPeriodId: string;
  periodStatus: PayPeriodStatus;
  currencies: ReconciliationCurrency[];
};

export type ReconciliationCurrency = {
  currency: string;
  ledgerMinutes: number;
  earnedMinor: number;
  previousProcessMinor: number;
  needsReviewMinor: number;
  awaitingApprovalMinor: number;
  approvedUnpaidMinor: number;
  paidMinor: number;
  toCalculateMinor: number;
  toCalculateCoaches: number;
  heldMinor: number;
  differenceMinor: number;
  approvedEntries: number;
  approvedMinutes: number;
  mismatchedEntries: number;
  billExpectedMinor: number;
  billedMinor: number;
  notInvoicedEntries: number;
  balanced: boolean;
  held: HeldBalance[];
  heldEarlier: HeldBalance[];
  /** Missing from a backend older than this screen. */
  billingGaps?: BillingGap[];
  openBatchId: string | null;
};

/** Pay was corrected, but the club is still billed for the approved minutes. Below zero: billed too much. */
export type BillingGap = {
  timesheetId: string;
  coachName: string | null;
  clubName: string | null;
  workDate: string;
  paidMinutes: number;
  billedMinutes: number;
  invoiced: boolean;
  amountMinor: number;
};

/** Which card level set a rate. */
export type RateScope = "PLATFORM" | "ORGANIZATION" | "COACH" | "COACH_AT_ORGANIZATION";

/** The rates the cards give a placement. Pay is null for Ops: they only see that a card sets it. */
export type RateQuote = {
  enabled: boolean;
  billMinorPerHour: number | null;
  billFrom: RateScope | null;
  paySet: boolean;
  payMinorPerHour: number | null;
  payFrom: RateScope | null;
};

/** One placement a rate card change moves (Finance only). */
export type RateImpactLine = {
  placementId: string;
  coachName: string | null;
  clubName: string | null;
  effectiveOn: string;
  fromBill: number;
  fromPay: number;
  toBill: number;
  toPay: number;
};

export type RateCardVersionStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "WITHDRAWN";

export type RateCardVersion = {
  id: string;
  rateCardId: string;
  versionNo: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  billMinorPerHour: number | null;
  payMinorPerHour: number | null;
  status: RateCardVersionStatus;
  reason: string | null;
  proposedBy: string | null;
  proposedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  impact: RateImpactLine[];
  mayDecide: boolean;
};

export type RateCard = {
  id: string;
  scope: RateScope;
  organizationId: string | null;
  organizationName: string | null;
  coachUserId: string | null;
  coachName: string | null;
  name: string;
  currency: string;
  status: string;
  createdAt: string;
  versions: RateCardVersion[];
};

export type RatePreview = { placements: number; impact: RateImpactLine[] };

/** Rates Ops asked for that differ from the cards (Finance only). */
export type RateRequest = {
  id: string;
  coachUserId: string;
  coachName: string | null;
  organizationId: string;
  clubName: string | null;
  placementId: string | null;
  startsOn: string | null;
  endsOn: string | null;
  requestedBillMinorPerHour: number;
  requestedPayMinorPerHour: number;
  cardBillMinorPerHour: number | null;
  cardPayMinorPerHour: number | null;
  rateReason: string | null;
  requestedBy: string | null;
  requestedAt: string;
  state: string;
  decisionReason: string | null;
  mayDecide: boolean;
};

export type ReadinessRecordStatus = "VERIFIED" | "PENDING" | "FAILED" | "REVOKED";

/** One compliance record (Trivium staff only, never clubs). */
export type ReadinessRecord = {
  id: string;
  checkCode: string;
  status: ReadinessRecordStatus;
  completedOn: string | null;
  expiresOn: string | null;
  hasEvidence: boolean;
  evidenceContentType: string | null;
  notes: string | null;
  recordedBy: string | null;
  recordedAt: string;
};

export type CoachReadinessRecords = {
  coachUserId: string;
  coachName: string | null;
  checks: {
    code: string;
    label: string;
    mode: "BLOCK" | "WARN" | "OFF";
    result: "PASS" | "WARN" | "BLOCK" | "OFF";
    detail: string | null;
    expiresOn: string | null;
    flaggedUntil: string | null;
    current: ReadinessRecord | null;
    history: ReadinessRecord[];
  }[];
};
