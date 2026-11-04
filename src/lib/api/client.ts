// The one API surface screens use, through the hooks in src/lib/queries.
// Each method maps to a row of the PRD "API surface" table.

import { createMockAdapter } from "./mock/adapter";
import { hasLiveApiBase } from "./http/request";
import { fetchMe } from "./http/me";
import {
  checkIn as checkInLive,
  createQuest as createQuestLive,
  deleteQuest as deleteQuestLive,
  fetchQuest,
  fetchQuests,
  joinQuest as joinQuestLive,
  leaveQuest as leaveQuestLive,
  startQuest as startQuestLive,
  updateQuest as updateQuestLive,
} from "./http/quests";
import { fetchRegions, fetchStop, fetchStops } from "./http/stops";
import {
  approveCheckIn as approveCheckInLive,
  approveSuggestion as approveSuggestionLive,
  deleteArea as deleteAreaLive,
  deleteRegion as deleteRegionLive,
  fetchAdminAreas,
  fetchAdminQuests,
  fetchAdminRegions,
  fetchAdminStops,
  fetchAdminSuggestions,
  fetchUnverifiedCheckIns,
  rejectSuggestion as rejectSuggestionLive,
  setQuestHidden as setQuestHiddenLive,
  upsertArea as upsertAreaLive,
  upsertRegion as upsertRegionLive,
  upsertStop as upsertStopLive,
} from "./http/admin";
import { createSuggestion as createSuggestionLive } from "./http/suggestions";
import type {
  AdminAreaView,
  AdminCheckInView,
  AdminQuestView,
  AdminRegionView,
  AdminSuggestionView,
  ApproveSuggestionInput,
  CheckInInput,
  CheckInResult,
  CreateQuestInput,
  CreateSuggestionInput,
  JoinQuestInput,
  MeResponse,
  QuestDetail,
  QuestListItem,
  QuestsFilter,
  RegionGroup,
  RejectReason,
  Stop,
  StopDetail,
  StopSuggestion,
  StopView,
  UpdateQuestInput,
  UpsertAreaInput,
  UpsertRegionInput,
  UpsertStopInput,
} from "./types";

export interface ApiClient {
  /** GET /api/quests?category= — the Discover feed. */
  getQuests(filter?: QuestsFilter): Promise<QuestListItem[]>;
  /** GET /api/quests/:id */
  getQuest(id: string): Promise<QuestDetail>;
  /** POST /api/quests */
  createQuest(input: CreateQuestInput): Promise<QuestDetail>;
  /** PATCH /api/quests/:id */
  updateQuest(id: string, input: UpdateQuestInput): Promise<QuestDetail>;
  /** DELETE /api/quests/:id */
  deleteQuest(id: string): Promise<void>;
  /** POST /api/quests/:id/join */
  joinQuest(id: string, input?: JoinQuestInput): Promise<QuestDetail>;
  /** POST /api/quests/:id/leave */
  leaveQuest(id: string): Promise<QuestDetail>;
  /** POST /api/quests/:id/start — joined player begins the route. */
  startQuest(id: string): Promise<QuestDetail>;
  /** POST /api/quests/:id/check-ins */
  checkIn(questId: string, input: CheckInInput): Promise<CheckInResult>;

  /** GET /api/v1/regions — regions with areas. */
  getRegions(): Promise<RegionGroup[]>;
  /** GET /api/stops — live stops only. */
  getStops(): Promise<StopView[]>;
  /** GET /api/stops/:id */
  getStop(id: string): Promise<StopDetail>;
  /** POST /api/suggestions */
  createSuggestion(input: CreateSuggestionInput): Promise<StopSuggestion>;
  /** GET /api/me */
  getMe(): Promise<MeResponse>;

  // Admin: every method throws FORBIDDEN for players.
  /** GET /api/admin/suggestions — the pending queue. */
  getSuggestions(): Promise<AdminSuggestionView[]>;
  /** POST /api/admin/suggestions/:id/approve */
  approveSuggestion(id: string, input: ApproveSuggestionInput): Promise<Stop>;
  /** POST /api/admin/suggestions/:id/reject */
  rejectSuggestion(id: string, reason: RejectReason): Promise<StopSuggestion>;
  /** GET /api/admin/stops — includes archived. */
  getAdminStops(): Promise<StopView[]>;
  /** POST / PATCH /api/admin/stops */
  upsertStop(input: UpsertStopInput): Promise<Stop>;
  /** GET /api/v1/admin/areas */
  getAdminAreas(): Promise<AdminAreaView[]>;
  /** POST / PATCH /api/v1/admin/areas */
  upsertArea(input: UpsertAreaInput): Promise<AdminAreaView>;
  /** DELETE /api/v1/admin/areas/:id */
  deleteArea(id: number): Promise<void>;
  /** GET /api/v1/admin/regions */
  getAdminRegions(): Promise<AdminRegionView[]>;
  /** POST / PATCH /api/v1/admin/regions */
  upsertRegion(input: UpsertRegionInput): Promise<AdminRegionView>;
  /** DELETE /api/v1/admin/regions/:id */
  deleteRegion(id: number): Promise<void>;
  /** GET /api/admin/quests — includes hidden. */
  getAdminQuests(): Promise<AdminQuestView[]>;
  /** PATCH /api/admin/quests/:id */
  setQuestHidden(id: string, hidden: boolean): Promise<AdminQuestView>;
  /** GET /api/admin/check-ins */
  getUnverifiedCheckIns(): Promise<AdminCheckInView[]>;
  /** POST /api/admin/check-ins/:id/approve */
  approveCheckIn(id: string): Promise<AdminCheckInView>;
}

export type ApiMode = "mock" | "http";

let client: ApiClient | undefined;
let warnedUnset = false;

/**
 * Live quests, me, suggestions, stops/regions, and admin when API_BASE is set.
 * Anything not listed still falls through to the mock adapter.
 */
function createHybridAdapter(): ApiClient {
  const mock = createMockAdapter({ skipMapDuplicateCheck: true });
  return {
    ...mock,
    getQuests: (filter) => fetchQuests(filter),
    getQuest: (id) => fetchQuest(id),
    createQuest: (input) => createQuestLive(input),
    updateQuest: (id, input) => updateQuestLive(id, input),
    deleteQuest: (id) => deleteQuestLive(id),
    joinQuest: (id, input) => joinQuestLive(id, input),
    leaveQuest: (id) => leaveQuestLive(id),
    startQuest: (id) => startQuestLive(id),
    checkIn: (questId, input) => checkInLive(questId, input),
    getMe: () => fetchMe(),
    getRegions: () => fetchRegions(),
    getStops: () => fetchStops(),
    getStop: (id) => fetchStop(id),
    createSuggestion: (input) => createSuggestionLive(input),
    getSuggestions: () => fetchAdminSuggestions(),
    approveSuggestion: (id, input) => approveSuggestionLive(id, input),
    rejectSuggestion: (id, reason) => rejectSuggestionLive(id, reason),
    getAdminStops: () => fetchAdminStops(),
    upsertStop: (input) => upsertStopLive(input),
    getAdminAreas: () => fetchAdminAreas(),
    upsertArea: (input) => upsertAreaLive(input),
    deleteArea: (id) => deleteAreaLive(id),
    getAdminRegions: () => fetchAdminRegions(),
    upsertRegion: (input) => upsertRegionLive(input),
    deleteRegion: (id) => deleteRegionLive(id),
    getAdminQuests: () => fetchAdminQuests(),
    setQuestHidden: (id, hidden) => setQuestHiddenLive(id, hidden),
    getUnverifiedCheckIns: () => fetchUnverifiedCheckIns(),
    approveCheckIn: (id) => approveCheckInLive(id),
  };
}

/** Picks the adapter from NEXT_PUBLIC_API_MODE ("mock" when unset). */
export function resolveApiClient(mode: string | undefined): ApiClient {
  if (mode === "http") throw new Error("http adapter not built yet");
  if (mode !== undefined && mode !== "" && mode !== "mock") {
    throw new Error(`Unknown NEXT_PUBLIC_API_MODE "${mode}"; use "mock" or "http"`);
  }
  if (!mode && !warnedUnset) {
    warnedUnset = true;
    console.warn('NEXT_PUBLIC_API_MODE is not set; using the "mock" API adapter.');
  }
  if (hasLiveApiBase()) return createHybridAdapter();
  return createMockAdapter();
}

export function getApiClient(): ApiClient {
  // Literal process.env read so Next inlines it into client bundles.
  client ??= resolveApiClient(process.env.NEXT_PUBLIC_API_MODE);
  return client;
}
