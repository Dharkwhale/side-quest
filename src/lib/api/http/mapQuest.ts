// Map live Discover / detail payloads onto QuestListItem / QuestDetail.

import type { Category } from "@/lib/tokens";
import { CATEGORIES, areaId } from "@/lib/tokens";
import type {
  MyCheckIn,
  MyQuestStatus,
  PublicPlayer,
  QuestBudget,
  QuestDetail,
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
  duration_text: string | null;
  cap: number | null;
  player_count: number;
  creator: ApiQuestListCreator;
  stops: ApiQuestListStop[];
  areas?: string[];
  my_status: "joined" | "waitlist" | "left" | null;
  based_on: { id: string; title?: string } | string | null;
}

/** Richer stop on GET /api/v1/quests/:id. */
export interface ApiQuestDetailStop extends ApiQuestListStop {
  position: number;
  est_time_text: string | null;
  tip: string | null;
  lat: number;
  lng: number;
  directions_url?: string | null;
  is_partner: boolean;
  partner_perk: string | null;
  closed?: boolean;
}

export interface ApiQuestDetailPlayer {
  id: string;
  handle: string;
  first_name: string;
  avatar_emoji: string;
  /** ISO time when they tapped Start; omitted/null until they begin. */
  started_at?: string | null;
}

export interface ApiQuestDetailCheckIn {
  stop_id?: string;
  stopId?: string;
  verified: boolean;
}

/** Wire shape from GET /api/v1/quests/:id. */
export interface ApiQuestDetail extends ApiQuestListItem {
  description: string;
  stops: ApiQuestDetailStop[];
  players: ApiQuestDetailPlayer[];
  waitlist_count?: number;
  whatsapp_url: string | null;
  my_check_ins: ApiQuestDetailCheckIn[];
  is_live: boolean;
  check_in_opens_on?: string | null;
  has_ended?: boolean;
  my_completed: boolean;
  /** Present when the API sends a completion timestamp. */
  my_completed_at?: string | null;
  /** Present once the current player has tapped Start. */
  my_started_at?: string | null;
  is_creator: boolean;
  can_edit: boolean;
  hidden: boolean;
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
    checkInRadiusM: null,
    maxAccuracyM: null,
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

function mapDetailStop(stop: ApiQuestDetailStop): QuestStopView {
  const category = asCategory(stop.category);
  const tip = stop.tip ?? "";
  const view: StopView = {
    id: stop.id,
    name: stop.name,
    areaId: areaId(stop.area),
    category,
    icon: stop.icon,
    tip,
    lat: stop.lat,
    lng: stop.lng,
    status: stop.closed ? "archived" : "live",
    discoveredBy: null,
    isPartner: stop.is_partner,
    partnerPerk: stop.partner_perk,
    checkInRadiusM: null,
    maxAccuracyM: null,
    createdAt: "",
    areaName: stop.area,
    regionId: regionIdFromName(stop.region),
    discoveredByHandle: null,
  };
  return {
    position: stop.position,
    estTimeText: stop.est_time_text ?? "",
    tip,
    stop: view,
  };
}

function mapMyCheckIns(rows: ApiQuestDetailCheckIn[] | undefined): MyCheckIn[] {
  return (rows ?? [])
    .map((row) => {
      const stopId = row.stop_id ?? row.stopId;
      if (!stopId) return null;
      return { stopId, verified: Boolean(row.verified) };
    })
    .filter((row): row is MyCheckIn => row !== null);
}

function mapPlayers(rows: ApiQuestDetailPlayer[] | undefined): PublicPlayer[] {
  return (rows ?? []).map((p) => ({
    firstName: p.first_name,
    avatarEmoji: p.avatar_emoji,
    startedAt: p.started_at ?? null,
  }));
}

function computeIsLive(quest: Pick<ApiQuestListItem, "scheduled_at" | "self_paced">): boolean {
  const scheduledAt = quest.scheduled_at;
  const selfPaced = quest.self_paced || scheduledAt === null;
  return selfPaced || (scheduledAt !== null && isTodayLocal(scheduledAt));
}

/** Map one GET /api/v1/quests row onto the Discover card shape. */
export function mapApiQuestListItem(quest: ApiQuestListItem): QuestListItem {
  const scheduledAt = quest.scheduled_at;
  return {
    id: quest.id,
    title: quest.title,
    description: "",
    category: asCategory(quest.category),
    level: quest.level,
    scheduledAt,
    cap: quest.cap,
    budget: asBudget(quest.budget),
    durationText: quest.duration_text ?? "",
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
    isLive: computeIsLive(quest),
    isCreator: false,
    canEdit: false,
    myCompletedAt: null,
    myStartedAt: null,
  };
}

/** Map GET /api/v1/quests/:id onto QuestDetail. */
export function mapApiQuestDetail(quest: ApiQuestDetail): QuestDetail {
  const listBase = mapApiQuestListItem(quest);
  return {
    ...listBase,
    description: quest.description ?? "",
    hidden: Boolean(quest.hidden),
    stops: (quest.stops ?? []).map(mapDetailStop),
    myCheckIns: mapMyCheckIns(quest.my_check_ins),
    isLive: typeof quest.is_live === "boolean" ? quest.is_live : listBase.isLive,
    isCreator: Boolean(quest.is_creator),
    canEdit: Boolean(quest.can_edit),
    // Live API may only send my_completed; a non-null stamp is enough for the UI.
    myCompletedAt: quest.my_completed
      ? (quest.my_completed_at ?? "1970-01-01T00:00:00.000Z")
      : null,
    myStartedAt: quest.my_started_at ?? null,
    players: mapPlayers(quest.players),
    whatsappUrl: quest.whatsapp_url,
  };
}
