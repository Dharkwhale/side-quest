// Map GET /api/v1/me onto MeResponse (header XP + My quests + suggestions).

import type { MeResponse, QuestListItem, Role, User } from "@/lib/api/types";
import {
  mapApiQuestListItem,
  type ApiQuestListItem,
} from "./mapQuest";
import { mapApiSuggestion, type ApiSuggestion } from "./mapSuggestion";

export type ApiMeSuggestion = ApiSuggestion;

export interface ApiMeQuest extends ApiQuestListItem {
  progress?: { checked_in: number; total: number };
  completed?: boolean;
}

export interface ApiMeResponse {
  id: string;
  email: string;
  name: string;
  handle: string;
  avatar_emoji: string;
  role: string;
  has_password?: boolean;
  xp_total: number;
  qp_total: number;
  level: number;
  xp_into_level?: number;
  xp_for_next_level?: number;
  next_level_at?: number;
  joined_count?: number;
  quests: {
    created: ApiMeQuest[];
    joined: ApiMeQuest[];
    past: ApiMeQuest[];
  };
  suggestions: ApiMeSuggestion[];
}

function asRole(value: string): Role {
  return value === "admin" ? "admin" : "player";
}

function mapUser(body: ApiMeResponse): User {
  return {
    id: body.id,
    email: body.email,
    name: body.name,
    handle: body.handle,
    avatarEmoji: body.avatar_emoji,
    role: asRole(body.role),
    xpTotal: body.xp_total,
    qpTotal: body.qp_total,
    level: body.level,
    createdAt: "",
  };
}

/** List-shaped me quest; marks completed past quests so splitMyQuests works. */
export function mapMeQuest(quest: ApiMeQuest): QuestListItem {
  const item = mapApiQuestListItem(quest);
  if (quest.completed) {
    // Self-paced past rows need a non-null completedAt for hasEnded().
    item.myCompletedAt = quest.scheduled_at ?? "1970-01-01T00:00:00.000Z";
    if (quest.progress) {
      item.myCheckIns = (quest.stops ?? [])
        .slice(0, quest.progress.checked_in)
        .map((stop) => ({ stopId: stop.id, verified: true }));
    }
  }
  return item;
}

/**
 * Fold API created/joined/past into MeResponse lists. Past rows are attached
 * to created or joined so existing splitMyQuests() still derives Past.
 */
export function mapApiMe(body: ApiMeResponse): MeResponse {
  const user = mapUser(body);
  const created = (body.quests?.created ?? []).map(mapMeQuest);
  const joined = (body.quests?.joined ?? []).map(mapMeQuest);

  for (const past of body.quests?.past ?? []) {
    const item = mapMeQuest(past);
    if (past.creator?.handle === user.handle) created.push(item);
    else joined.push(item);
  }

  return {
    user,
    createdQuests: created,
    joinedQuests: joined,
    suggestions: (body.suggestions ?? []).map((s) => mapApiSuggestion(s, user.id)),
  };
}
