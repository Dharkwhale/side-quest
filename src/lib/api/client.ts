// The one API surface screens use, through the hooks in src/lib/queries.
// Each method maps to a row of the PRD "API surface" table.

import { createMockAdapter } from "./mock/adapter";
import type {
  AdminCheckInView,
  AdminQuestView,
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
  RejectReason,
  Stop,
  StopDetail,
  StopSuggestion,
  StopView,
  UpdateQuestInput,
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
  /** POST /api/quests/:id/check-ins */
  checkIn(questId: string, input: CheckInInput): Promise<CheckInResult>;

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
  return createMockAdapter();
}

export function getApiClient(): ApiClient {
  // Literal process.env read so Next inlines it into client bundles.
  client ??= resolveApiClient(process.env.NEXT_PUBLIC_API_MODE);
  return client;
}
