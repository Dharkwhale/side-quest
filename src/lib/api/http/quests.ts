import type { Category } from "@/lib/tokens";
import {
  ApiError,
  type CheckInInput,
  type CheckInResult,
  type JoinQuestInput,
  type QuestDetail,
  type QuestListItem,
  type QuestsFilter,
} from "@/lib/api/types";
import { liveRequest } from "./request";
import {
  mapApiQuestDetail,
  mapApiQuestListItem,
  type ApiQuestDetail,
  type ApiQuestListItem,
} from "./mapQuest";

/** Wire shape from POST /api/v1/quests/:id/check-ins. */
export interface ApiCheckInResult {
  checked_in: boolean;
  verified: boolean;
  distance_m: number | null;
  accuracy_m?: number | null;
  failure: string | null;
  xp_awarded: number;
  quest_completed: boolean;
  completion_xp_awarded?: number;
}

function checkInFailureMessage(failure: string | null): string {
  if (failure === "too_far") {
    return "You’re too far from this stop. Get closer and try again.";
  }
  if (failure === "accuracy") {
    return "GPS isn’t accurate enough yet. Wait a moment and try again.";
  }
  return "Couldn’t check in here. Try again.";
}

export function mapApiCheckInResult(body: ApiCheckInResult): CheckInResult {
  if (!body.checked_in) {
    throw new ApiError("VALIDATION", checkInFailureMessage(body.failure));
  }
  return {
    verified: body.verified,
    distanceM: body.distance_m,
    xpAwarded: body.xp_awarded + (body.completion_xp_awarded ?? 0),
    questCompleted: body.quest_completed,
  };
}

/** App token → API query value (photo is "photography" on the wire). */
const API_CATEGORY: Partial<Record<Category, string>> = {
  photo: "photography",
};

/** GET /api/v1/quests?category= — Discover feed. */
export async function fetchQuests(filter: QuestsFilter = {}): Promise<QuestListItem[]> {
  const params = new URLSearchParams();
  if (filter.category) {
    params.set("category", API_CATEGORY[filter.category] ?? filter.category);
  }
  const query = params.toString();
  const path = query ? `/api/v1/quests?${query}` : "/api/v1/quests";
  const res = await liveRequest(path);
  const body = (await res.json()) as ApiQuestListItem[];
  return body.map(mapApiQuestListItem);
}

/** GET /api/v1/quests/:id */
export async function fetchQuest(id: string): Promise<QuestDetail> {
  const res = await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}`);
  const body = (await res.json()) as ApiQuestDetail;
  return mapApiQuestDetail(body);
}

/**
 * POST /api/v1/quests/:id/join — API returns a slim { status, player_count }.
 * Refetch detail so the UI gets myStatus, players, WhatsApp, etc.
 */
export async function joinQuest(
  id: string,
  input: JoinQuestInput = {},
): Promise<QuestDetail> {
  const body = input.waitlist ? { waitlist: true } : {};
  await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}/join`, {
    method: "POST",
    json: body,
  });
  return fetchQuest(id);
}

/** POST /api/v1/quests/:id/leave — slim response; refetch detail afterwards. */
export async function leaveQuest(id: string): Promise<QuestDetail> {
  await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}/leave`, {
    method: "POST",
    json: {},
  });
  return fetchQuest(id);
}

/** POST /api/v1/quests/:id/check-ins */
export async function checkIn(questId: string, input: CheckInInput): Promise<CheckInResult> {
  const res = await liveRequest(
    `/api/v1/quests/${encodeURIComponent(questId)}/check-ins`,
    {
      method: "POST",
      json: {
        stop_id: input.stopId,
        lat: input.lat,
        lng: input.lng,
        accuracy: input.accuracy,
        ...(input.unverified ? { unverified: true } : {}),
      },
    },
  );
  const body = (await res.json()) as ApiCheckInResult;
  return mapApiCheckInResult(body);
}
