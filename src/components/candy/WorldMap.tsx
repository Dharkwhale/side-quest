import { Fragment } from "react";
import type { RegionId, StopView } from "@/lib/api/types";
import { DECORATIONS } from "@/lib/tokens";
import { CandyNode } from "./CandyNode";
import { CandyRoad } from "./CandyRoad";
import { MapDeco } from "./MapDeco";
import { NodeLabel } from "./NodeLabel";
import { pct, verticalCurve, worldLayout } from "./geometry";

/** One stop on the quest map. A StopView fits as is. */
export type WorldStop = Pick<
  StopView,
  "id" | "name" | "areaName" | "regionId" | "icon" | "category" | "isPartner" | "discoveredByHandle"
>;

/** A region banner. The REGIONS token fits as is. */
export interface WorldRegion {
  id: RegionId;
  name: string;
  icon: string;
  /** Area names in display order; stops are sorted by this. */
  areas: readonly string[];
}

export interface WorldMapProps {
  /** Every live stop, in any order. */
  stops: readonly WorldStop[];
  /** Regions in map order. Regions without stops are skipped. */
  regions: readonly WorldRegion[];
  /** Called with the tapped stop. Makes stops buttons. */
  onStopClick?: (stop: WorldStop) => void;
  /** The viewer's handle: their discoveries read "found by you" in a gold bubble. */
  viewerHandle?: string;
}

/**
 * The all-stops quest map: one road through every stop, grouped under
 * region banners. Renders nothing when there are no stops; the screen
 * shows its own empty state.
 */
export function WorldMap({ stops, regions, onStopClick, viewerHandle }: WorldMapProps) {
  const groups = regions
    .map((region) => ({
      region,
      items: stops
        .filter((s) => s.regionId === region.id)
        .sort((a, b) => region.areas.indexOf(a.areaName) - region.areas.indexOf(b.areaName)),
    }))
    .filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;

  const layout = worldLayout(groups.map((g) => g.items.length));
  const { width: W, height: H } = layout;
  const d = verticalCurve([layout.roadStart, ...layout.items.flat()]);
  let j = 0;

  return (
    <div
      className="world-map-bg relative overflow-hidden rounded-candy-world border-4 border-white shadow-candy-world"
      style={{ aspectRatio: `${W} / ${H}` }}
    >
      <CandyRoad d={d} width={W} height={H} />

      {groups.map((g, gi) =>
        g.items.map((stop, i) => {
          const p = layout.items[gi][i];
          const deco = DECORATIONS[stop.category];
          const emoji = deco[j++ % deco.length];
          const mine = !!viewerHandle && stop.discoveredByHandle === viewerHandle;
          const credit = stop.discoveredByHandle
            ? `, found by ${mine ? "you" : stop.discoveredByHandle}`
            : "";
          const partner = stop.isPartner ? ", partner" : "";
          return (
            <Fragment key={stop.id}>
              <MapDeco emoji={emoji} at={p.deco} width={W} height={H} />
              <CandyNode
                variant={stop.isPartner ? "partner" : "stop"}
                size="sm"
                category={stop.category}
                icon={stop.icon}
                isNew={!!stop.discoveredByHandle}
                label={`${stop.name}, ${stop.areaName}${partner}`}
                onClick={onStopClick && (() => onStopClick(stop))}
                at={{ left: pct(p.x, W), top: pct(p.y, H) }}
              />
              <NodeLabel
                name={stop.name}
                subtitle={`${stop.areaName}${partner}${credit}`}
                x={p.x}
                top={pct(p.y, H)}
                width={W}
                mine={mine}
              />
            </Fragment>
          );
        }),
      )}

      {groups.map((g, gi) => (
        <div
          key={g.region.id}
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-candy-banner border-3 border-white bg-purple px-4 pt-1.5 pb-1 text-center text-candy-lg leading-[1.1] font-extrabold whitespace-nowrap text-white shadow-candy-banner text-shadow-candy-banner"
          style={{ top: pct(layout.banners[gi].y, H) }}
        >
          {g.region.icon} {g.region.name}
          <small className="block text-candy-2xs font-bold opacity-85">
            {g.items.length} stop{g.items.length > 1 ? "s" : ""}
          </small>
        </div>
      ))}
    </div>
  );
}
