// Discover / Quest map filters: city (via region) and when (calendar presets).

import type { QuestListItem, StopView } from "@/lib/api/types";
import {
  CITIES,
  CITY_REGIONS,
  WHEN_PRESETS,
  cityForRegionId,
  type CityId,
  type RegionId,
  type WhenId,
} from "@/lib/tokens";

export type CitySelection = CityId | null;
export type WhenSelection = WhenId;

export function parseCity(value: string | null): CitySelection {
  if (!value) return null;
  return Object.hasOwn(CITIES, value) ? (value as CityId) : null;
}

export function parseWhen(value: string | null): WhenSelection {
  if (!value || !Object.hasOwn(WHEN_PRESETS, value)) return "any";
  return value as WhenId;
}

/** Build a Discover query string from the three filters. */
export function discoverSearch(parts: {
  category?: string | null;
  city?: CitySelection;
  when?: WhenSelection;
}): string {
  const q = new URLSearchParams();
  if (parts.category) q.set("category", parts.category);
  if (parts.city) q.set("city", parts.city);
  if (parts.when && parts.when !== "any") q.set("when", parts.when);
  const s = q.toString();
  return s ? `?${s}` : "";
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Whether a quest’s scheduledAt matches a Discover when-preset. */
export function matchesWhen(
  scheduledAt: string | null,
  when: WhenSelection,
  now = new Date(),
): boolean {
  if (when === "any") return true;
  if (when === "self_paced") return scheduledAt == null;
  if (scheduledAt == null) return false;

  const scheduled = new Date(scheduledAt);
  if (Number.isNaN(scheduled.getTime())) return false;

  const today = startOfLocalDay(now);
  const day = startOfLocalDay(scheduled);

  if (when === "today") return localDayKey(day) === localDayKey(today);

  if (when === "week") {
    const end = new Date(today);
    end.setDate(end.getDate() + 7);
    return day >= today && day < end;
  }

  if (when === "weekend") {
    const dow = today.getDay(); // 0 Sun … 6 Sat
    const toSat = dow === 6 ? 0 : dow === 0 ? -1 : 6 - dow;
    const sat = new Date(today);
    sat.setDate(sat.getDate() + toSat);
    const sun = new Date(sat);
    sun.setDate(sun.getDate() + 1);
    return day >= sat && day <= sun;
  }

  return true;
}

/** Soonest scheduled first; self-paced at the end. */
export function sortBySchedule(quests: QuestListItem[]): QuestListItem[] {
  return [...quests].sort((a, b) => {
    if (a.scheduledAt && b.scheduledAt) {
      return Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);
    }
    if (a.scheduledAt) return -1;
    if (b.scheduledAt) return 1;
    return 0;
  });
}

export function regionInCity(regionId: RegionId, city: CityId): boolean {
  return (CITY_REGIONS[city] as readonly string[]).includes(regionId);
}

export function stopMatchesCity(stop: Pick<StopView, "regionId">, city: CitySelection): boolean {
  if (city == null) return true;
  return regionInCity(stop.regionId, city);
}

/**
 * A quest is “in” a city when every stop on its route sits in that city’s
 * regions (mapped via CITY_REGIONS).
 */
export function questMatchesCity(
  quest: { stops: readonly { stop: { regionId: RegionId } }[] },
  city: CitySelection,
): boolean {
  if (city == null) return true;
  if (quest.stops.length === 0) return false;
  return quest.stops.every((s) => regionInCity(s.stop.regionId, city));
}

export function filterDiscoverQuests(
  quests: QuestListItem[],
  city: CitySelection,
  when: WhenSelection,
  now = new Date(),
): QuestListItem[] {
  const filtered = quests.filter(
    (quest) => questMatchesCity(quest, city) && matchesWhen(quest.scheduledAt, when, now),
  );
  return sortBySchedule(filtered);
}

export function filterStopsByCity(stops: StopView[], city: CitySelection): StopView[] {
  return stops.filter((stop) => stopMatchesCity(stop, city));
}

export function filterRegionIdsForCity(city: CitySelection): RegionId[] | null {
  if (city == null) return null;
  return [...CITY_REGIONS[city]];
}

/** Regions (and their banners) for the selected city. */
export function filterRegionsByCity<T extends { id: RegionId }>(
  regions: readonly T[],
  city: CitySelection,
): T[] {
  if (city == null) return [...regions];
  return regions.filter((region) => regionInCity(region.id, city));
}

/** @deprecated use stopMatchesCity / questMatchesCity */
export function matchesCity(city: CitySelection, itemCity: CityId = "lagos"): boolean {
  if (city == null) return true;
  return itemCity === city;
}

export { cityForRegionId };
