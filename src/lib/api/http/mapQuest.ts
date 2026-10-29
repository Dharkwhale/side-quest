// Map live Discover list payloads onto QuestListItem.

import type { Category } from "@/lib/tokens";
import { CATEGORIES, areaId } from "@/lib/tokens";
import type {
  MyQuestStatus,
  QuestBudget,
  QuestListItem,
  QuestStopView,
  QuestVisibility,
  StopView,
} from "@/lib/api/types";
import { QUEST_BUDGETS, QUEST_VISIBILITIES } from "@/lib/api/types";
import { regionIdFromName } from "./mapStop";

/** Wire shape from GET /api/v1/quests (list item). */
export interface ApiQuestListStop {
  id: string;
  name: string;
  icon: string;
  category: string;
  area: string;
  region: string;
}

export interface ApiQuestListCreator {
  id: string;
  handle: string;
  first_name: string;
  avatar_emoji: string;
}

export interface ApiQuestListItem {
  id: string;
  title: string;
  category: string;
  level: number;
  visibility: string;
  scheduled_at: string | null;
  self_paced: boolean;
  budget: string;
  budget_label?: string;
  duration_text: string;
  cap: number | null;
  player_count: number;
  creator: ApiQuestListCreator;
  stops: ApiQuestListStop[];
  areas?: string[];
  my_status: "joined" | "waitlist" | "left" | null;
  based_on: { id: string; title?: string } | string | null;
}

const CATEGORY_ALIASES: Record<string, Category> = {
  photography: "photo",
  photo: "photo",
};

export function asCategory(value: string): Category {
  if (value in CATEGORIES) return value as Category;
  return CATEGORY_ALIASES[value] ?? "random";
}

function asBudget(value: string): QuestBudget {
  return (QUEST_BUDGETS as readonly string[]).includes(value)
    ? (value as QuestBudget)
    : "flexible";
}

function asVisibility(value: string): QuestVisibility {
  return (QUEST_VISIBILITIES as readonly string[]).includes(value)
    ? (value as QuestVisibility)
    : "public";
}

function asMyStatus(value: ApiQuestListItem["my_status"]): MyQuestStatus {
  if (value === "joined" || value === "waitlist") return value;
  return "none";
}

function basedOnQuestId(value: ApiQuestListItem["based_on"]): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.id ?? null;
}

function isTodayLocal(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function mapListStop(stop: ApiQuestListStop, position: number): QuestStopView {
  const category = asCategory(stop.category);
  const view: StopView = {
    id: stop.id,
    name: stop.name,
    areaId: areaId(stop.area),
    category,
    icon: stop.icon,
    tip: "",
    lat: 0,
    lng: 0,
    status: "live",
    discoveredBy: null,
    isPartner: false,
    partnerPerk: null,
    createdAt: "",
    areaName: stop.area,
    regionId: regionIdFromName(stop.region),
    discoveredByHandle: null,
  };
  return {
    position,
    estTimeText: "",
    tip: "",
    stop: view,
  };
}

/** Map one GET /api/v1/quests row onto the Discover card shape. */
export function mapApiQuestListItem(quest: ApiQuestListItem): QuestListItem {
  const scheduledAt = quest.scheduled_at;
  const selfPaced = quest.self_paced || scheduledAt === null;
  return {
    id: quest.id,
    title: quest.title,
    description: "",
    category: asCategory(quest.category),
    level: quest.level,
    scheduledAt,
    cap: quest.cap,
    budget: asBudget(quest.budget),
    durationText: quest.duration_text,
    visibility: asVisibility(quest.visibility),
    basedOnQuestId: basedOnQuestId(quest.based_on),
    hidden: false,
    createdAt: "",
    creator: {
      name: quest.creator.first_name,
      handle: quest.creator.handle,
      avatarEmoji: quest.creator.avatar_emoji,
    },
    stops: (quest.stops ?? []).map((stop, index) => mapListStop(stop, index + 1)),
    playerCount: quest.player_count,
    myStatus: asMyStatus(quest.my_status),
    myCheckIns: [],
    isLive: selfPaced || (scheduledAt !== null && isTodayLocal(scheduledAt)),
    isCreator: false,
    canEdit: false,
    myCompletedAt: null,
  };
}
