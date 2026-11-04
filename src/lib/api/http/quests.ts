import type { Category } from "@/lib/tokens";
import {
  ApiError,
  type CheckInInput,
  type CheckInResult,
  type CreateQuestInput,
  type JoinQuestInput,
  type QuestDetail,
  type QuestListItem,
  type QuestsFilter,
  type UpdateQuestInput,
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
  // Live API enum is "low_accuracy" (not "accuracy").
  if (failure === "low_accuracy" || failure === "accuracy") {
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

function apiCategory(category: Category): string {
  return API_CATEGORY[category] ?? category;
}

/** Build POST /api/v1/quests JSON from CreateQuestInput. */
export function toApiCreateQuestBody(input: CreateQuestInput): Record<string, unknown> {
  return {
    title: input.title,
    description: input.description,
    category: apiCategory(input.category),
    scheduled_at: input.scheduledAt,
    cap: input.cap,
    budget: input.budget,
    duration_text: input.durationText || null,
    whatsapp_url: input.whatsappUrl,
    visibility: input.visibility,
    ...(input.basedOnQuestId ? { based_on_quest_id: input.basedOnQuestId } : {}),
    stops: input.stops.map((stop) => ({
      stop_id: stop.stopId,
      est_time_text: stop.estTimeText || null,
      ...(stop.tip != null && stop.tip !== "" ? { tip: stop.tip } : {}),
    })),
  };
}

/** Build PATCH /api/v1/quests/:id JSON from a partial update. */
export function toApiUpdateQuestBody(input: UpdateQuestInput): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (input.title !== undefined) body.title = input.title;
  if (input.description !== undefined) body.description = input.description;
  if (input.category !== undefined) body.category = apiCategory(input.category);
  if (input.scheduledAt !== undefined) body.scheduled_at = input.scheduledAt;
  if (input.cap !== undefined) body.cap = input.cap;
  if (input.budget !== undefined) body.budget = input.budget;
  if (input.durationText !== undefined) body.duration_text = input.durationText || null;
  if (input.whatsappUrl !== undefined) body.whatsapp_url = input.whatsappUrl;
  if (input.visibility !== undefined) body.visibility = input.visibility;
  if (input.stops !== undefined) {
    body.stops = input.stops.map((stop) => ({
      stop_id: stop.stopId,
      est_time_text: stop.estTimeText || null,
      ...(stop.tip != null && stop.tip !== "" ? { tip: stop.tip } : {}),
    }));
  }
  return body;
}

/** GET /api/v1/quests?category= — Discover feed. */
export async function fetchQuests(filter: QuestsFilter = {}): Promise<QuestListItem[]> {
  const params = new URLSearchParams();
  if (filter.category) {
    params.set("category", apiCategory(filter.category));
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

/**
 * POST /api/v1/quests/:id/start — joined player begins the route.
 * Slim response; refetch detail for started_at on the player roster.
 */
export async function startQuest(id: string): Promise<QuestDetail> {
  await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}/start`, {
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

/** POST /api/v1/quests — publish; response is quest detail. */
export async function createQuest(input: CreateQuestInput): Promise<QuestDetail> {
  const res = await liveRequest("/api/v1/quests", {
    method: "POST",
    json: toApiCreateQuestBody(input),
  });
  const body = (await res.json()) as ApiQuestDetail;
  return mapApiQuestDetail(body);
}

/** PATCH /api/v1/quests/:id — creator only while nobody else has joined. */
export async function updateQuest(
  id: string,
  input: UpdateQuestInput,
): Promise<QuestDetail> {
  const res = await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    json: toApiUpdateQuestBody(input),
  });
  const body = (await res.json()) as ApiQuestDetail;
  return mapApiQuestDetail(body);
}

/** DELETE /api/v1/quests/:id — 204 No Content. */
export async function deleteQuest(id: string): Promise<void> {
  await liveRequest(`/api/v1/quests/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
