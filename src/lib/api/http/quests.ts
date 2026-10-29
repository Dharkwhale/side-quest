import type { Category } from "@/lib/tokens";
import type {
  JoinQuestInput,
  QuestDetail,
  QuestListItem,
  QuestsFilter,
} from "@/lib/api/types";
import { liveRequest } from "./request";
import {
  mapApiQuestDetail,
  mapApiQuestListItem,
  type ApiQuestDetail,
  type ApiQuestListItem,
} from "./mapQuest";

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
