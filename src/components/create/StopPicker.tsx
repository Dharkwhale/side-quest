"use client";

import { useState } from "react";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { categoryVars } from "@/components/candy/vars";
import { QUEST_STOPS_MAX } from "@/lib/api/schemas";
import type { StopView } from "@/lib/api/types";
import { useRegions, useStops } from "@/lib/queries/stops";
import { APP_NAME, CATEGORIES } from "@/lib/tokens";
import { CARD, CARD_TITLE, HINT } from "./styles";

export interface StopPickerProps {
  /** The route, in order; picked tiles show their number. */
  stopIds: string[];
  onToggle: (id: string) => void;
  onSuggest: () => void;
}

const TILE =
  "relative flex items-center gap-2 rounded-candy-tile border-3 border-card-edge bg-card px-2.5 pt-2 pb-1.5 text-left text-candy-sm leading-[1.15] font-bold text-ink aria-pressed:border-[var(--c)] aria-pressed:tile-picked disabled:cursor-not-allowed disabled:opacity-40";

/** Search text matches the name, the area or the category label. */
export function matchesSearch(stop: StopView, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${stop.name} ${stop.areaName} ${CATEGORIES[stop.category].label}`
    .toLowerCase()
    .includes(q);
}

/** "Pick stops": search plus tiles grouped by region, as in the prototype's picker(). */
export function StopPicker({ stopIds, onToggle, onSuggest }: StopPickerProps) {
  const stops = useStops();
  const [query, setQuery] = useState("");
  const full = stopIds.length >= QUEST_STOPS_MAX;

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
        <Regions stops={stops.data} query={query} stopIds={stopIds} full={full} onToggle={onToggle} />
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

function Regions({
  stops,
  query,
  stopIds,
  full,
  onToggle,
}: {
  stops: StopView[];
  query: string;
  stopIds: string[];
  full: boolean;
  onToggle: (id: string) => void;
}) {
  const regions = useRegions();
  const regionGroups = regions.data ?? [];
  const groups = regionGroups
    .map((region) => {
      const areaOrder = region.areas.map((a) => a.name);
      const items = stops
        .filter((s) => s.regionId === region.id && matchesSearch(s, query))
        .sort((a, b) => areaOrder.indexOf(a.areaName) - areaOrder.indexOf(b.areaName));
      return { region, items };
    })
    .filter((g) => g.items.length > 0);

  if (groups.length === 0) {
    return (
      <p className={HINT}>
        No stop matches “{query.trim()}”. Suggest it to the {APP_NAME} team.
      </p>
    );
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
