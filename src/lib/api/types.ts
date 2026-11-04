// The API contract. Entities mirror the PRD "Data model" (camelCase columns);
// request and response types mirror the PRD "API surface". Both the mock
// adapter and the phase-2 HTTP adapter implement this, so screens never
// depend on which one is running.

import type { Category, RegionId } from "@/lib/tokens";

export type { Category, RegionId };

/** ISO 8601 timestamp. */
export type IsoDate = string;

export type Role = "player" | "admin";

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  email: string;
  name: string;
  handle: string;
  avatarEmoji: string;
  role: Role;
  /** Sum of the user's XP ledger rows. */
  xpTotal: number;
  /** Sum of the user's QP ledger rows. */
  qpTotal: number;
  /** Derived from xpTotal: level n needs 250 × n × (n − 1) / 2 XP. */
  level: number;
  createdAt: IsoDate;
}

export interface Region {
  id: RegionId;
  name: string;
  icon: string;
  sortOrder: number;
  city: string;
}

export interface Area {
  id: string;
  name: string;
  regionId: RegionId;
  sortOrder: number;
}

/** GET /api/v1/regions item (and token fallback) for area dropdowns / grouping. */
export interface RegionGroup {
  id: RegionId;
  name: string;
  icon: string;
  sortOrder: number;
  /** Live API numeric region id; needed for admin area create/edit. */
  apiId?: number;
  areas: {
    id: string;
    name: string;
    /** Live API numeric area id; needed for POST /suggestions. */
    apiId?: number;
  }[];
}

export type StopStatus = "live" | "archived";

export interface Stop {
  id: string;
  name: string;
  areaId: string;
  category: Category;
  icon: string;
  tip: string;
  lat: number;
  lng: number;
  status: StopStatus;
  /** User id of the player whose suggestion became this stop. */
  discoveredBy: string | null;
  isPartner: boolean;
  partnerPerk: string | null;
  /**
   * Admin-only GPS gate (metres). Null = API default (200 m radius /
   * 100 m accuracy). Player stop list responses omit these.
   */
  checkInRadiusM: number | null;
  maxAccuracyM: number | null;
  createdAt: IsoDate;
}

export type SuggestionStatus = "pending" | "approved" | "rejected";

export const REJECT_REASONS = [
  "Already a stop",
  "Not a public place",
  "Not enough info",
  "Permanently closed",
] as const;

export type RejectReason = (typeof REJECT_REASONS)[number];

export interface StopSuggestion {
  id: string;
  userId: string;
  name: string;
  areaId: string;
  category: Category;
  reason: string;
  hasVisited: boolean;
  status: SuggestionStatus;
  rejectReason: RejectReason | null;
  /** The stop created on approval. */
  stopId: string | null;
  reviewedBy: string | null;
  reviewedAt: IsoDate | null;
}

export interface QuestStop {
  questId: string;
  stopId: string;
  /** 1-based order in the route. */
  position: number;
  estTimeText: string;
  /**
   * Quest-specific tip, shown instead of the stop's own tip. Not in the PRD
   * data model yet; the backend schema needs a nullable quest_stops.tip.
   */
  tip: string | null;
}

/**
 * Invite-only quests never list on Discover or stop details, but open and
 * join normally by their link. Not in the PRD data model yet; the backend
 * schema needs quests.visibility.
 */
export const QUEST_VISIBILITIES = ["public", "invite_only"] as const;

export type QuestVisibility = (typeof QUEST_VISIBILITIES)[number];

/**
 * Budget per person, picked from fixed bands. Replaces the PRD's free-text
 * budget_text; the backend schema needs quests.budget as this enum.
 */
export const QUEST_BUDGETS = [
  "free",
  "under_5k",
  "5k_15k",
  "15k_30k",
  "over_30k",
  "flexible",
] as const;

export type QuestBudget = (typeof QUEST_BUDGETS)[number];

export interface Quest {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: Category;
  level: number;
  /** null means self-paced. */
  scheduledAt: IsoDate | null;
  /** null means no player limit. The creator counts toward it. */
  cap: number | null;
  budget: QuestBudget;
  durationText: string;
  whatsappUrl: string | null;
  visibility: QuestVisibility;
  /** The quest this one was copied from with Run it back; null for an original. */
  basedOnQuestId: string | null;
  hidden: boolean;
  createdAt: IsoDate;
}

export type QuestPlayerStatus = "joined" | "waitlist" | "left";

export interface QuestPlayer {
  questId: string;
  userId: string;
  status: QuestPlayerStatus;
  joinedAt: IsoDate;
  /** When they tapped Start on the route map; null until they begin. */
  startedAt: IsoDate | null;
  completedAt: IsoDate | null;
}

/** Raw GPS coordinates are never stored, only distance and accuracy. */
export interface CheckIn {
  id: string;
  questId: string;
  stopId: string;
  userId: string;
  accuracyM: number | null;
  distanceM: number | null;
  verified: boolean;
  approvedBy: string | null;
  createdAt: IsoDate;
}

export type PointsKind = "xp" | "qp";

export type PointsRefType = "check_in" | "quest" | "suggestion" | "seed";

/** Append-only audit trail; balances are sums over these rows. */
export interface PointsEntry {
  id: string;
  userId: string;
  kind: PointsKind;
  amount: number;
  reason: string;
  refType: PointsRefType;
  refId: string | null;
  createdAt: IsoDate;
}

// ---------------------------------------------------------------------------
// Views returned by the API
// ---------------------------------------------------------------------------

/** What other players may see of someone on a quest. */
export interface PublicPlayer {
  firstName: string;
  avatarEmoji: string;
  /** Set once this player has tapped Start on the route. */
  startedAt: IsoDate | null;
}

export interface QuestCreator {
  name: string;
  handle: string;
  avatarEmoji: string;
}

export interface StopView extends Stop {
  areaName: string;
  regionId: RegionId;
  /** Handle of the player credited with discovering the stop. */
  discoveredByHandle: string | null;
}

export interface QuestStopView {
  position: number;
  estTimeText: string;
  /** Quest tip if set, otherwise the stop's tip. */
  tip: string;
  stop: StopView;
}

export type MyQuestStatus = "none" | "joined" | "waitlist";

export interface MyCheckIn {
  stopId: string;
  verified: boolean;
}

/** GET /api/quests item. */
export interface QuestListItem extends Omit<Quest, "creatorId" | "whatsappUrl"> {
  creator: QuestCreator;
  stops: QuestStopView[];
  /** Players with status joined, creator included. */
  playerCount: number;
  myStatus: MyQuestStatus;
  myCheckIns: MyCheckIn[];
  /** Self-paced, or scheduled for today (local date). */
  isLive: boolean;
  isCreator: boolean;
  /** Creator, and nobody else has joined or waitlisted. */
  canEdit: boolean;
  /** Set once the current player has finished every stop. */
  myCompletedAt: IsoDate | null;
  /** Set once the current player has tapped Start on the route. */
  myStartedAt: IsoDate | null;
}

/** GET /api/quests/:id. */
export interface QuestDetail extends QuestListItem {
  players: PublicPlayer[];
  /** Only returned to joined players; null for everyone else. */
  whatsappUrl: string | null;
}

export interface QuestRef {
  id: string;
  title: string;
  category: Category;
}

/** GET /api/stops/:id. */
export interface StopDetail extends StopView {
  quests: QuestRef[];
}

/** GET /api/me. */
export interface MeResponse {
  user: User;
  createdQuests: QuestListItem[];
  joinedQuests: QuestListItem[];
  suggestions: StopSuggestion[];
}

/** GET /api/admin/suggestions item. */
export interface AdminSuggestionView extends StopSuggestion {
  suggester: { name: string; handle: string };
  areaName: string;
  /** A live stop whose name looks like this one, if any, with its area. */
  duplicateOf: { id: string; name: string; areaName: string } | null;
}

/** GET /api/admin/quests item. */
export interface AdminQuestView extends Quest {
  creator: QuestCreator;
  playerCount: number;
  stopCount: number;
}

/** GET /api/admin/check-ins item. */
export interface AdminCheckInView extends CheckIn {
  questTitle: string;
  stopName: string;
  player: { name: string; handle: string };
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface QuestsFilter {
  category?: Category;
}

export interface QuestStopInput {
  stopId: string;
  estTimeText: string;
  tip?: string | null;
}

/** POST /api/quests. */
export interface CreateQuestInput {
  title: string;
  description: string;
  category: Category;
  scheduledAt: IsoDate | null;
  cap: number | null;
  budget: QuestBudget;
  durationText: string;
  whatsappUrl: string | null;
  visibility: QuestVisibility;
  /** Set when the draft came from Run it back. */
  basedOnQuestId?: string | null;
  /** 2–6 live stops, in route order. */
  stops: QuestStopInput[];
}

/** PATCH /api/quests/:id. A quest's origin never changes after publish. */
export type UpdateQuestInput = Partial<Omit<CreateQuestInput, "basedOnQuestId">>;

/** POST /api/quests/:id/join. */
export interface JoinQuestInput {
  /** Accept a waitlist spot when the quest is full; otherwise QUEST_FULL. */
  waitlist?: boolean;
}

/** POST /api/quests/:id/check-ins. Coordinates may be null only when unverified. */
export interface CheckInInput {
  stopId: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  unverified?: boolean;
}

export interface CheckInResult {
  verified: boolean;
  distanceM: number | null;
  xpAwarded: number;
  questCompleted: boolean;
}

/** POST /api/suggestions. */
export interface CreateSuggestionInput {
  name: string;
  areaId: string;
  category: Category;
  reason: string;
  hasVisited: boolean;
}

/** POST /api/admin/suggestions/:id/approve. */
export interface ApproveSuggestionInput {
  lat: number;
  lng: number;
  icon: string;
  /** Final name; defaults to the suggested name. */
  name?: string;
  /** Defaults to the suggester's reason. */
  tip?: string;
}

/** POST / PATCH /api/admin/stops. Without id it creates a stop. */
export interface UpsertStopInput {
  id?: string;
  name: string;
  areaId: string;
  category: Category;
  icon: string;
  tip: string;
  lat: number;
  lng: number;
  status: StopStatus;
  isPartner: boolean;
  partnerPerk: string | null;
  /** Null = default on create; on edit, null resets to the API default. */
  checkInRadiusM: number | null;
  maxAccuracyM: number | null;
}

/** Quest blocking an area/region edit or delete today. */
export interface AdminLiveQuest {
  id: string;
  title: string;
}

/** GET /api/v1/admin/areas item. */
export interface AdminAreaView {
  id: number;
  name: string;
  sortOrder: number;
  regionApiId: number;
  regionId: RegionId;
  regionName: string;
  regionIcon: string;
  city: string;
  stopCount: number;
  locked: boolean;
  liveQuests: AdminLiveQuest[];
  canDelete: boolean;
}

/** POST / PATCH /api/v1/admin/areas. Without id it creates an area. */
export interface UpsertAreaInput {
  id?: number;
  name: string;
  regionApiId: number;
  /** Omit on create to append at the end of the region. */
  sortOrder?: number;
}

/** GET /api/v1/admin/regions item. */
export interface AdminRegionView {
  id: number;
  name: string;
  icon: string;
  city: string;
  sortOrder: number;
  areaCount: number;
  stopCount: number;
  locked: boolean;
  liveQuests: AdminLiveQuest[];
  canDelete: boolean;
}

/** POST / PATCH /api/v1/admin/regions. Without id it creates a region. */
export interface UpsertRegionInput {
  id?: number;
  name: string;
  icon: string;
  city: string;
  /** Omit on create to append at the end of the list. */
  sortOrder?: number;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export const ERROR_CODES = [
  "NOT_FOUND",
  "FORBIDDEN",
  "VALIDATION",
  "QUEST_FULL",
  "NOT_LIVE",
  "DUPLICATE",
  "LIMIT_REACHED",
  "CONFLICT",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Mirrors the API's `{ error: { code, message } }` body. */
export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
