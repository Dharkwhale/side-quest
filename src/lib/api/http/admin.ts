// Live admin HTTP: suggestions queue, stops, quests, unverified check-ins.

import type { Category, RegionId } from "@/lib/tokens";
import { areaId } from "@/lib/tokens";
import {
  type AdminAreaView,
  type AdminCheckInView,
  type AdminLiveQuest,
  type AdminQuestView,
  type AdminRegionView,
  type AdminSuggestionView,
  type ApproveSuggestionInput,
  type RejectReason,
  type Stop,
  type StopSuggestion,
  type StopView,
  type UpsertAreaInput,
  type UpsertRegionInput,
  type UpsertStopInput,
} from "@/lib/api/types";
import { liveRequest } from "./request";
import { asCategory } from "./mapQuest";
import { mapApiStop, regionIdFromName, type ApiStopListItem } from "./mapStop";
import { fromApiRejectReason, toApiRejectReason } from "./rejectReasons";
import { resolveAreaApiId } from "./suggestions";

// -- Suggestions ------------------------------------------------------------

interface ApiDuplicateHint {
  id: string;
  name: string;
  area?: { id: number; name: string } | string;
  area_name?: string;
}

interface ApiAdminSuggestion {
  id: string;
  name: string;
  area: { id: number; name: string } | string;
  region?: string;
  category: string;
  reason: string;
  has_visited: boolean;
  suggester: { id?: string; handle: string; name: string };
  created_at?: string;
  duplicate_hints?: ApiDuplicateHint[];
  status?: string;
  reject_reason?: string | null;
  stop_id?: string | null;
  reviewed_at?: string | null;
}

function areaNameFrom(area: ApiAdminSuggestion["area"]): string {
  return typeof area === "string" ? area : area.name;
}

function duplicateAreaName(hint: ApiDuplicateHint): string {
  if (hint.area_name) return hint.area_name;
  if (!hint.area) return "";
  return typeof hint.area === "string" ? hint.area : hint.area.name;
}

export function mapApiAdminSuggestion(row: ApiAdminSuggestion): AdminSuggestionView {
  const areaName = areaNameFrom(row.area);
  const hint = row.duplicate_hints?.[0] ?? null;
  return {
    id: row.id,
    userId: row.suggester.id ?? "",
    name: row.name,
    areaId: areaId(areaName),
    category: asCategory(row.category),
    reason: row.reason,
    hasVisited: row.has_visited,
    status: "pending",
    rejectReason: fromApiRejectReason(row.reject_reason ?? null),
    stopId: row.stop_id ?? null,
    reviewedBy: null,
    reviewedAt: row.reviewed_at ?? null,
    suggester: { name: row.suggester.name, handle: row.suggester.handle },
    areaName,
    duplicateOf: hint
      ? {
          id: hint.id,
          name: hint.name,
          areaName: duplicateAreaName(hint),
        }
      : null,
  };
}

/** GET /api/v1/admin/suggestions */
export async function fetchAdminSuggestions(): Promise<AdminSuggestionView[]> {
  const res = await liveRequest("/api/v1/admin/suggestions");
  const body = (await res.json()) as ApiAdminSuggestion[];
  return body.map(mapApiAdminSuggestion);
}

/** POST /api/v1/admin/suggestions/:id/approve — slim response; synthesize a Stop. */
export async function approveSuggestion(
  id: string,
  input: ApproveSuggestionInput,
): Promise<Stop> {
  const res = await liveRequest(
    `/api/v1/admin/suggestions/${encodeURIComponent(id)}/approve`,
    {
      method: "POST",
      json: {
        lat: input.lat,
        lng: input.lng,
        icon: input.icon,
        ...(input.name != null && input.name !== "" ? { name: input.name } : {}),
        ...(input.tip != null ? { tip: input.tip } : {}),
      },
    },
  );
  const body = (await res.json()) as {
    id: string;
    status: string;
    stop_id: string;
    qp_awarded: number;
  };
  return {
    id: body.stop_id,
    name: input.name ?? "",
    areaId: "",
    category: "random",
    icon: input.icon,
    tip: input.tip ?? "",
    lat: input.lat,
    lng: input.lng,
    status: "live",
    discoveredBy: null,
    isPartner: false,
    partnerPerk: null,
    checkInRadiusM: null,
    maxAccuracyM: null,
    createdAt: "",
  };
}

/** POST /api/v1/admin/suggestions/:id/reject */
export async function rejectSuggestion(
  id: string,
  reason: RejectReason,
): Promise<StopSuggestion> {
  await liveRequest(`/api/v1/admin/suggestions/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    json: { reason: toApiRejectReason(reason) },
  });
  return {
    id,
    userId: "",
    name: "",
    areaId: "",
    category: "random",
    reason: "",
    hasVisited: false,
    status: "rejected",
    rejectReason: reason,
    stopId: null,
    reviewedBy: null,
    reviewedAt: null,
  };
}

// -- Stops ------------------------------------------------------------------

interface ApiAdminStop extends ApiStopListItem {
  status: "live" | "archived";
  created_at?: string;
  check_in_radius_m?: number | null;
  max_accuracy_m?: number | null;
}

function mapAdminStop(row: ApiAdminStop): StopView {
  const view = mapApiStop(row, row.status);
  if (row.created_at) view.createdAt = row.created_at;
  view.checkInRadiusM =
    typeof row.check_in_radius_m === "number" ? row.check_in_radius_m : null;
  view.maxAccuracyM = typeof row.max_accuracy_m === "number" ? row.max_accuracy_m : null;
  return view;
}

/** GET /api/v1/admin/stops — includes archived. */
export async function fetchAdminStops(): Promise<StopView[]> {
  const res = await liveRequest("/api/v1/admin/stops");
  const body = (await res.json()) as ApiAdminStop[];
  return body.map(mapAdminStop);
}

const API_CATEGORY: Partial<Record<Category, string>> = {
  photo: "photography",
};

function apiCategory(category: Category): string {
  return API_CATEGORY[category] ?? category;
}

function toApiStopBody(input: UpsertStopInput, areaApiId: number): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: input.name,
    category: apiCategory(input.category),
    area_id: areaApiId,
    icon: input.icon,
    tip: input.tip || "",
    lat: input.lat,
    lng: input.lng,
    status: input.status,
    is_partner: input.isPartner,
    partner_perk: input.isPartner ? input.partnerPerk : null,
  };
  // Create: omit nulls (API defaults). Edit: send null to reset.
  if (input.id) {
    body.check_in_radius_m = input.checkInRadiusM;
    body.max_accuracy_m = input.maxAccuracyM;
  } else {
    if (input.checkInRadiusM != null) body.check_in_radius_m = input.checkInRadiusM;
    if (input.maxAccuracyM != null) body.max_accuracy_m = input.maxAccuracyM;
  }
  return body;
}

/** POST /api/v1/admin/stops or PATCH /api/v1/admin/stops/:id */
export async function upsertStop(input: UpsertStopInput): Promise<Stop> {
  const areaApiId = await resolveAreaApiId(input.areaId);
  const json = toApiStopBody(input, areaApiId);
  const res = input.id
    ? await liveRequest(`/api/v1/admin/stops/${encodeURIComponent(input.id)}`, {
        method: "PATCH",
        json,
      })
    : await liveRequest("/api/v1/admin/stops", { method: "POST", json });
  const body = (await res.json()) as ApiAdminStop;
  const view = mapAdminStop(body);
  return view;
}

// -- Quests -----------------------------------------------------------------

interface ApiAdminQuest {
  id: string;
  title: string;
  category: string;
  visibility: string;
  hidden: boolean;
  scheduled_at: string | null;
  creator_handle: string;
  player_count: number;
  cap: number | null;
  created_at: string;
}

export function mapApiAdminQuest(row: ApiAdminQuest): AdminQuestView {
  return {
    id: row.id,
    creatorId: "",
    title: row.title,
    description: "",
    category: asCategory(row.category),
    level: 1,
    scheduledAt: row.scheduled_at,
    cap: row.cap,
    budget: "flexible",
    durationText: "",
    whatsappUrl: null,
    visibility: row.visibility === "invite_only" ? "invite_only" : "public",
    basedOnQuestId: null,
    hidden: row.hidden,
    createdAt: row.created_at,
    creator: {
      name: row.creator_handle,
      handle: row.creator_handle,
      avatarEmoji: "",
    },
    playerCount: row.player_count,
    stopCount: 0,
  };
}

/** GET /api/v1/admin/quests */
export async function fetchAdminQuests(): Promise<AdminQuestView[]> {
  const res = await liveRequest("/api/v1/admin/quests");
  const body = (await res.json()) as ApiAdminQuest[];
  return body.map(mapApiAdminQuest);
}

/** PATCH /api/v1/admin/quests/:id — hide / unhide. */
export async function setQuestHidden(id: string, hidden: boolean): Promise<AdminQuestView> {
  const res = await liveRequest(`/api/v1/admin/quests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    json: { hidden },
  });
  const body = (await res.json()) as ApiAdminQuest;
  return mapApiAdminQuest(body);
}

// -- Check-ins --------------------------------------------------------------

interface ApiAdminCheckIn {
  id: string;
  quest_id: string;
  quest_title: string;
  stop_id: string;
  stop_name: string;
  user: { id: string; handle: string; name: string };
  distance_m: number | null;
  accuracy_m: number | null;
  created_at: string;
}

export function mapApiAdminCheckIn(row: ApiAdminCheckIn): AdminCheckInView {
  return {
    id: row.id,
    questId: row.quest_id,
    stopId: row.stop_id,
    userId: row.user.id,
    accuracyM: row.accuracy_m,
    distanceM: row.distance_m,
    verified: false,
    approvedBy: null,
    createdAt: row.created_at,
    questTitle: row.quest_title,
    stopName: row.stop_name,
    player: { name: row.user.name, handle: row.user.handle },
  };
}

/** GET /api/v1/admin/check-ins */
export async function fetchUnverifiedCheckIns(): Promise<AdminCheckInView[]> {
  const res = await liveRequest("/api/v1/admin/check-ins");
  const body = (await res.json()) as ApiAdminCheckIn[];
  return body.map(mapApiAdminCheckIn);
}

/** POST /api/v1/admin/check-ins/:id/approve — slim XP body; return a verified stub. */
export async function approveCheckIn(id: string): Promise<AdminCheckInView> {
  await liveRequest(`/api/v1/admin/check-ins/${encodeURIComponent(id)}/approve`, {
    method: "POST",
  });
  return {
    id,
    questId: "",
    stopId: "",
    userId: "",
    accuracyM: null,
    distanceM: null,
    verified: true,
    approvedBy: null,
    createdAt: "",
    questTitle: "",
    stopName: "",
    player: { name: "", handle: "" },
  };
}

// -- Areas & regions --------------------------------------------------------

interface ApiAdminLiveQuest {
  id: string;
  title: string;
}

interface ApiAdminAreaRegion {
  id: number;
  name: string;
  city?: string;
  icon?: string;
  sort_order?: number;
}

interface ApiAdminArea {
  id: number;
  name: string;
  region_id?: number;
  sort_order: number;
  region?: ApiAdminAreaRegion | string;
  city?: string;
  stop_count?: number;
  locked?: boolean;
  live_quests?: ApiAdminLiveQuest[];
  can_delete?: boolean;
}

interface ApiAdminRegion {
  id: number;
  name: string;
  icon: string;
  city: string;
  sort_order: number;
  area_count?: number;
  stop_count?: number;
  locked?: boolean;
  live_quests?: ApiAdminLiveQuest[];
  can_delete?: boolean;
}

function mapLiveQuests(rows: ApiAdminLiveQuest[] | undefined): AdminLiveQuest[] {
  return (rows ?? []).map((q) => ({ id: q.id, title: q.title }));
}

export function mapApiAdminArea(row: ApiAdminArea): AdminAreaView {
  const regionName =
    typeof row.region === "string" ? row.region : (row.region?.name ?? "");
  const regionApiId =
    typeof row.region === "object" && row.region
      ? row.region.id
      : (row.region_id ?? 0);
  const regionIcon =
    typeof row.region === "object" && row.region ? (row.region.icon ?? "") : "";
  const city =
    row.city ??
    (typeof row.region === "object" && row.region ? (row.region.city ?? "") : "");
  const tokenId: RegionId = regionName ? regionIdFromName(regionName) : "main";
  const locked = row.locked === true;
  const liveQuests = mapLiveQuests(row.live_quests);
  const stopCount = row.stop_count ?? 0;
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    regionApiId,
    regionId: tokenId,
    regionName: regionName || tokenId,
    regionIcon,
    city,
    stopCount,
    locked,
    liveQuests,
    canDelete: row.can_delete === true,
  };
}

export function mapApiAdminRegion(row: ApiAdminRegion): AdminRegionView {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    city: row.city,
    sortOrder: row.sort_order,
    areaCount: row.area_count ?? 0,
    stopCount: row.stop_count ?? 0,
    locked: row.locked === true,
    liveQuests: mapLiveQuests(row.live_quests),
    canDelete: row.can_delete === true,
  };
}

function toApiAreaBody(input: UpsertAreaInput): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: input.name,
    region_id: input.regionApiId,
  };
  if (input.sortOrder != null) body.sort_order = input.sortOrder;
  return body;
}

function toApiRegionBody(input: UpsertRegionInput): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: input.name,
    icon: input.icon,
    city: input.city,
  };
  if (input.sortOrder != null) body.sort_order = input.sortOrder;
  return body;
}

/** GET /api/v1/admin/areas */
export async function fetchAdminAreas(): Promise<AdminAreaView[]> {
  const res = await liveRequest("/api/v1/admin/areas");
  const body = (await res.json()) as ApiAdminArea[];
  return body.map(mapApiAdminArea);
}

/** POST /api/v1/admin/areas or PATCH /api/v1/admin/areas/:id */
export async function upsertArea(input: UpsertAreaInput): Promise<AdminAreaView> {
  const json = toApiAreaBody(input);
  const res = input.id
    ? await liveRequest(`/api/v1/admin/areas/${encodeURIComponent(String(input.id))}`, {
        method: "PATCH",
        json,
      })
    : await liveRequest("/api/v1/admin/areas", { method: "POST", json });
  const body = (await res.json()) as ApiAdminArea;
  return mapApiAdminArea(body);
}

/** DELETE /api/v1/admin/areas/:id */
export async function deleteArea(id: number): Promise<void> {
  await liveRequest(`/api/v1/admin/areas/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}

/** GET /api/v1/admin/regions */
export async function fetchAdminRegions(): Promise<AdminRegionView[]> {
  const res = await liveRequest("/api/v1/admin/regions");
  const body = (await res.json()) as ApiAdminRegion[];
  return body.map(mapApiAdminRegion);
}

/** POST /api/v1/admin/regions or PATCH /api/v1/admin/regions/:id */
export async function upsertRegion(input: UpsertRegionInput): Promise<AdminRegionView> {
  const json = toApiRegionBody(input);
  const res = input.id
    ? await liveRequest(`/api/v1/admin/regions/${encodeURIComponent(String(input.id))}`, {
        method: "PATCH",
        json,
      })
    : await liveRequest("/api/v1/admin/regions", { method: "POST", json });
  const body = (await res.json()) as ApiAdminRegion;
  return mapApiAdminRegion(body);
}

/** DELETE /api/v1/admin/regions/:id */
export async function deleteRegion(id: number): Promise<void> {
  await liveRequest(`/api/v1/admin/regions/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}
