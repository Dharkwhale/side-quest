// Map live API (snake_case / nested) payloads onto app StopView / RegionGroup.

import type { Category, RegionId } from "@/lib/tokens";
import { CATEGORIES, REGIONS, areaId } from "@/lib/tokens";
import type { QuestRef, RegionGroup, StopDetail, StopView } from "@/lib/api/types";

/** Wire shapes from GET /api/v1/regions and /stops (Postman examples). */
export interface ApiArea {
  id: number;
  name: string;
}

export interface ApiRegion {
  id: number;
  name: string;
  icon: string;
  sort_order: number;
  city: string;
  areas: ApiArea[];
}

export interface ApiStopListItem {
  id: string;
  name: string;
  icon: string;
  category: string;
  tip: string;
  lat: number;
  lng: number;
  directions_url?: string;
  area: { id: number; name: string };
  region: { id: number; name: string; icon: string; sort_order: number };
  is_partner: boolean;
  partner_perk: string | null;
  discovered_by_handle: string | null;
}

export interface ApiStopDetail extends ApiStopListItem {
  status: "live" | "archived";
  quests: Array<{
    id: string;
    title: string;
    category: string;
    scheduled_at?: string | null;
    self_paced?: boolean;
    player_count?: number;
    cap?: number | null;
  }>;
}

const REGION_BY_NAME: Record<string, RegionId> = Object.fromEntries(
  REGIONS.map((r) => [r.name, r.id]),
) as Record<string, RegionId>;

/** Extra live/mock aliases that aren't the canonical REGIONS[].name. */
const REGION_ALIASES: Record<string, RegionId> = {
  Ibadan: "ibadan-north",
};

export function regionIdFromName(name: string): RegionId {
  return (
    REGION_BY_NAME[name] ??
    REGION_ALIASES[name] ??
    // Admin-created regions that aren't in the static token list yet.
    (areaId(name) as RegionId)
  );
}

function asCategory(value: string): Category {
  if (value in CATEGORIES) return value as Category;
  // Live API uses "photography"; tokens use "photo".
  if (value === "photography") return "photo";
  return "random";
}

export function mapApiRegion(region: ApiRegion): RegionGroup {
  return {
    id: regionIdFromName(region.name),
    name: region.name,
    icon: region.icon,
    sortOrder: region.sort_order,
    apiId: region.id,
    areas: region.areas.map((area) => ({
      id: areaId(area.name),
      name: area.name,
      apiId: area.id,
    })),
  };
}

export function mapApiStop(stop: ApiStopListItem, status: "live" | "archived" = "live"): StopView {
  return {
    id: stop.id,
    name: stop.name,
    areaId: areaId(stop.area.name),
    category: asCategory(stop.category),
    icon: stop.icon,
    tip: stop.tip ?? "",
    lat: stop.lat,
    lng: stop.lng,
    status,
    discoveredBy: null,
    isPartner: stop.is_partner,
    partnerPerk: stop.partner_perk,
    checkInRadiusM: null,
    maxAccuracyM: null,
    createdAt: "",
    areaName: stop.area.name,
    regionId: regionIdFromName(stop.region.name),
    discoveredByHandle: stop.discovered_by_handle,
  };
}

export function mapApiStopDetail(stop: ApiStopDetail): StopDetail {
  const quests: QuestRef[] = (stop.quests ?? []).map((q) => ({
    id: q.id,
    title: q.title,
    category: asCategory(q.category),
  }));
  return {
    ...mapApiStop(stop, stop.status),
    quests,
  };
}

/** Token REGIONS as RegionGroup[] for mock / offline fallback. */
export function regionGroupsFromTokens(): RegionGroup[] {
  return REGIONS.map((region, index) => ({
    id: region.id,
    name: region.name,
    icon: region.icon,
    sortOrder: index + 1,
    areas: region.areas.map((name) => ({ id: areaId(name), name })),
  }));
}
