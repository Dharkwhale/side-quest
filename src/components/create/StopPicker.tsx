"use client";

import { useState } from "react";
import { CandyButton } from "@/components/candy/CandyButton";
import { Chip } from "@/components/candy/Chip";
import { FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { categoryVars } from "@/components/candy/vars";
import { FilterChips } from "@/components/discover/FilterChips";
import { QUEST_STOPS_MAX } from "@/lib/api/schemas";
import type { RegionGroup, RegionId, StopView } from "@/lib/api/types";
import { useRegions, useStops } from "@/lib/queries/stops";
import { APP_NAME, CATEGORIES, type Category } from "@/lib/tokens";
import { CARD, CARD_TITLE, HINT } from "./styles";

export interface StopPickerProps {
  /** The route, in order; picked tiles show their number. */
  stopIds: string[];
  onToggle: (id: string) => void;
  onSuggest: () => void;
}

const TILE =
  "relative flex items-center gap-2 rounded-candy-tile border-3 border-card-edge bg-card px-2.5 pt-2 pb-1.5 text-left text-candy-sm leading-[1.15] font-bold text-ink aria-pressed:border-[var(--c)] aria-pressed:tile-picked disabled:cursor-not-allowed disabled:opacity-40";

const CHIP_RAIL =
  "no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pt-1.5 pb-0.5";

/** Search text matches the name, the area or the category label. */
export function matchesSearch(stop: StopView, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${stop.name} ${stop.areaName} ${CATEGORIES[stop.category].label}`
    .toLowerCase()
    .includes(q);
}

/** True when the stop passes search + region + category filters. */
export function matchesFilters(
  stop: StopView,
  query: string,
  regionId: RegionId | null,
  category: Category | null,
): boolean {
  if (!matchesSearch(stop, query)) return false;
  if (regionId !== null && stop.regionId !== regionId) return false;
  if (category !== null && stop.category !== category) return false;
  return true;
}

/** "Pick stops": search, region/category chips, tiles grouped by region. */
export function StopPicker({ stopIds, onToggle, onSuggest }: StopPickerProps) {
  const stops = useStops();
  const regions = useRegions();
  const [query, setQuery] = useState("");
  const [regionId, setRegionId] = useState<RegionId | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const full = stopIds.length >= QUEST_STOPS_MAX;
  const regionGroups = regions.data ?? [];

  return (
    <section className={CARD} aria-labelledby="pick-title">
      <h2 id="pick-title" className={CARD_TITLE}>
        Pick stops
      </h2>
      <label className={`${FIELD_LABEL} mt-2`}>
        Search the map
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Beach, Yaba, suya…"
          autoComplete="off"
          className={FIELD_INPUT}
        />
      </label>

      <div className="mt-2.5">
        <p className="text-candy-xs font-bold text-muted">Region</p>
        <div role="group" aria-label="Filter by region" className={CHIP_RAIL}>
          <Chip size="small" pressed={regionId === null} onClick={() => setRegionId(null)}>
            ✨ All
          </Chip>
          {regionGroups.map((region) => (
            <Chip
              key={region.id}
              size="small"
              pressed={regionId === region.id}
              onClick={() => setRegionId(region.id)}
            >
              {region.icon} {region.name}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mt-2">
        <p className="text-candy-xs font-bold text-muted">Category</p>
        <div role="group" aria-label="Filter by category" className={CHIP_RAIL}>
          <FilterChips selected={category} onSelect={setCategory} bare size="small" />
        </div>
      </div>

      {stops.isPending ? (
        <div role="status" className="mt-3.5 grid grid-cols-2 gap-2">
          <span className="sr-only">Loading stops</span>
          {Array.from({ length: 6 }, (_, k) => (
            <div
              key={k}
              aria-hidden="true"
              className="h-13 rounded-candy-tile bg-chip motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : stops.isError ? (
        <div role="alert" className="text-center">
          <p className={HINT}>Couldn’t load the stops.</p>
          <CandyButton size="small" onClick={() => stops.refetch()} disabled={stops.isFetching}>
            {stops.isFetching ? "Retrying…" : "Retry"}
          </CandyButton>
        </div>
      ) : stops.data.length === 0 ? (
        <p className={HINT}>No stops on the map yet. Suggest the first one.</p>
      ) : (
        <Regions
          stops={stops.data}
          regions={regionGroups}
          query={query}
          regionId={regionId}
          category={category}
          stopIds={stopIds}
          full={full}
          onToggle={onToggle}
        />
      )}

      <div className="mt-3.5 flex items-center justify-between gap-2.5 border-t-2 border-dashed border-card-edge pt-3 font-bold">
        <span>Place not on the map?</span>
        <CandyButton variant="gold" size="small" onClick={onSuggest}>
          Suggest a stop
        </CandyButton>
      </div>
    </section>
  );
}

function emptyFilterHint(
  query: string,
  regionId: RegionId | null,
  category: Category | null,
  regions: RegionGroup[],
): string {
  const bits: string[] = [];
  if (query.trim()) bits.push(`“${query.trim()}”`);
  if (regionId !== null) {
    const name = regions.find((r) => r.id === regionId)?.name ?? regionId;
    bits.push(name);
  }
  if (category !== null) bits.push(CATEGORIES[category].label);
  if (bits.length === 0) return "No stops match.";
  return `No stop matches ${bits.join(" · ")}. Suggest it to the ${APP_NAME} team.`;
}

function Regions({
  stops,
  regions,
  query,
  regionId,
  category,
  stopIds,
  full,
  onToggle,
}: {
  stops: StopView[];
  regions: RegionGroup[];
  query: string;
  regionId: RegionId | null;
  category: Category | null;
  stopIds: string[];
  full: boolean;
  onToggle: (id: string) => void;
}) {
  const visibleRegions =
    regionId === null ? regions : regions.filter((r) => r.id === regionId);

  const groups = visibleRegions
    .map((region) => {
      const areaOrder = region.areas.map((a) => a.name);
      const items = stops
        .filter((s) => s.regionId === region.id && matchesFilters(s, query, null, category))
        .sort((a, b) => areaOrder.indexOf(a.areaName) - areaOrder.indexOf(b.areaName));
      return { region, items };
    })
    .filter((g) => g.items.length > 0);

  if (groups.length === 0) {
    return <p className={HINT}>{emptyFilterHint(query, regionId, category, regions)}</p>;
  }

  return groups.map(({ region, items }) => (
    <div key={region.id}>
      <h3 className="mt-3.5 mb-1.5 text-candy-region font-extrabold">
        <span aria-hidden="true">{region.icon}</span> {region.name}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {items.map((stop) => {
          const index = stopIds.indexOf(stop.id);
          const picked = index > -1;
          return (
            <button
              key={stop.id}
              type="button"
              aria-pressed={picked}
              disabled={!picked && full}
              onClick={() => onToggle(stop.id)}
              className={TILE}
              style={categoryVars(stop.category)}
            >
              <span aria-hidden="true" className="flex-none text-candy-icon-sm">
                {stop.icon}
              </span>
              <span>
                {stop.name}
                <small className="block text-candy-2xs font-semibold text-muted">
                  {stop.areaName}
                  {stop.isPartner && ", 💎 partner"}
                </small>
              </span>
              {picked && (
                <span className="absolute -top-2.25 -right-1.75 grid size-6 place-items-center rounded-full border-2 border-white bg-[var(--c)] text-candy-xs font-extrabold text-white">
                  <span className="sr-only">, stop </span>
                  {index + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  ));
}
