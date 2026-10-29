// The one API surface screens use, through the hooks in src/lib/queries.
// Each method maps to a row of the PRD "API surface" table.

import { createMockAdapter, normalizeName } from "./mock/adapter";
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
  updateQuest as updateQuestLive,
} from "./http/quests";
import { fetchRegions, fetchStop, fetchStops } from "./http/stops";
import {
  ApiError,
  type AdminCheckInView,
  type AdminQuestView,
  type AdminSuggestionView,
  type ApproveSuggestionInput,
  type CheckInInput,
  type CheckInResult,
  type CreateQuestInput,
  type CreateSuggestionInput,
  type JoinQuestInput,
  type MeResponse,
  type QuestDetail,
  type QuestListItem,
  type QuestsFilter,
  type RegionGroup,
  type RejectReason,
  type Stop,
  type StopDetail,
  type StopSuggestion,
  type StopView,
  type UpdateQuestInput,
  type UpsertStopInput,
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
 * Live quests (list/detail/join/leave/check-in/create/edit/delete), me, and
 * stops/regions when API_BASE is set. Admin stays on mock until wired.
 * Suggest duplicates check the live map, not the mock seed.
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
    checkIn: (questId, input) => checkInLive(questId, input),
    getMe: () => fetchMe(),
    getRegions: () => fetchRegions(),
    getStops: () => fetchStops(),
    getStop: (id) => fetchStop(id),
    createSuggestion: async (input: CreateSuggestionInput) => {
      const live = await fetchStops();
      const name = normalizeName(input.name);
      const stop = live.find((s) => normalizeName(s.name) === name);
      if (stop) {
        throw new ApiError("DUPLICATE", `${stop.name} is already on the map`);
      }
      return mock.createSuggestion(input);
    },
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
