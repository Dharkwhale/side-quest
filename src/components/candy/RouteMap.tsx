import { Fragment } from "react";
import type { PublicPlayer, QuestStopView, StopView } from "@/lib/api/types";
import { DECORATIONS, FACE_COLOURS, type Category } from "@/lib/tokens";
import { CandyNode } from "./CandyNode";
import { CandyRoad } from "./CandyRoad";
import { MapDeco } from "./MapDeco";
import { NodeLabel } from "./NodeLabel";
import { pct, routeLayout, verticalCurve } from "./geometry";
import { categoryVars } from "./vars";

/** One stop on a quest route. A QuestStopView fits as is. */
export type RouteStop = Pick<QuestStopView, "position" | "estTimeText"> & {
  stop: Pick<StopView, "id" | "name" | "areaName" | "icon">;
};

export interface RouteMapProps {
  /** Stops in route order. */
  stops: readonly RouteStop[];
  /** Tints the background and fills the stop nodes. */
  category: Category;
  /** Stop ids with a verified check-in; those nodes show a green ✓. */
  doneStopIds?: readonly string[];
  /** Stop ids with an unverified check-in; those nodes show an amber ⏳. */
  pendingStopIds?: readonly string[];
  /** Shows the bobbing "You" bubble above Start (the player has joined). */
  showYou?: boolean;
  /** Avatar in the "You" bubble. */
  youEmoji?: string;
  /** Other joined players who have tapped Start (shown beside the node). */
  startedPlayers?: readonly PublicPlayer[];
  /** XP for finishing, shown on the trophy label ("+400 XP"). */
  xpReward: number;
  /** Called when Start is tapped. Makes the Start node a button. */
  onStartClick?: () => void;
  /** Called with the tapped stop and its 0-based index. Makes stops buttons. */
  onStopClick?: (stop: RouteStop, index: number) => void;
  /** Called when the trophy is tapped. Makes the trophy a button. */
  onTrophyClick?: () => void;
}

/** The vertical quest route: Start, numbered stops, then the trophy. */
export function RouteMap({
  stops,
  category,
  doneStopIds = [],
  pendingStopIds = [],
  showYou = false,
  youEmoji = "🧑🏾",
  startedPlayers = [],
  xpReward,
  onStartClick,
  onStopClick,
  onTrophyClick,
}: RouteMapProps) {
  const layout = routeLayout(stops.length);
  const { width: W, height: H, start, trophy } = layout;
  const deco = DECORATIONS[category];
  const d = verticalCurve([start, ...layout.stops, trophy]);
  const decoAt = (k: number, p: { deco: { x: number; y: number } }) => (
    <MapDeco emoji={deco[k % deco.length]} at={p.deco} width={W} height={H} />
  );
  const startedFaces = startedPlayers.slice(0, 4);

  return (
    <div
      className="route-map-bg relative overflow-hidden rounded-candy-world border-4 border-white shadow-candy-world"
      style={{ ...categoryVars(category), aspectRatio: `${W} / ${H}` }}
    >
      <CandyRoad d={d} width={W} height={H} />

      {decoAt(0, start)}
      <CandyNode
        variant="start"
        label="Start"
        onClick={onStartClick}
        at={{ left: pct(start.x, W), top: pct(start.y, H) }}
      />
      {showYou && (
        <div
          className="absolute flex -translate-x-1/2 -translate-y-full animate-bob items-center gap-1 rounded-full bg-white pt-0.5 pr-2.5 pl-1 text-candy-sm font-extrabold text-plum shadow-candy-me motion-reduce:animate-none"
          style={{ left: pct(start.x, W), top: pct(start.y - 40, H) }}
        >
          <span aria-hidden="true" className="text-candy-icon-sm">
            {youEmoji}
          </span>
          You
        </div>
      )}
      {startedFaces.length > 0 && (
        <ul
          aria-label="Players who started"
          className="absolute flex -translate-y-1/2"
          style={{ left: pct(start.x + 48, W), top: pct(start.y, H) }}
        >
          {startedFaces.map((player, i) => (
            <li
              key={`${player.firstName}-${i}`}
              title={player.firstName}
              className="-ml-1.5 grid size-6 place-items-center rounded-full border-2 border-white text-[11px] first:ml-0"
              style={{ background: FACE_COLOURS[i % FACE_COLOURS.length] }}
            >
              <span aria-hidden="true">{player.avatarEmoji}</span>
              <span className="sr-only">{player.firstName} started</span>
            </li>
          ))}
        </ul>
      )}

      {stops.map((s, i) => {
        const p = layout.stops[i];
        const n = i + 1;
        const done = doneStopIds.includes(s.stop.id);
        const pending = !done && pendingStopIds.includes(s.stop.id);
        return (
          <Fragment key={`${s.position}-${s.stop.id}`}>
            {decoAt(n, p)}
            <CandyNode
              variant={done ? "done" : pending ? "pending" : "stop"}
              icon={s.stop.icon}
              number={n}
              label={`Stop ${n}: ${s.stop.name}, ${s.stop.areaName}${done ? ", done" : pending ? ", waiting for admin" : ""}`}
              onClick={onStopClick && (() => onStopClick(s, i))}
              at={{ left: pct(p.x, W), top: pct(p.y, H) }}
            />
            <NodeLabel
              name={s.stop.name}
              subtitle={`${s.stop.areaName}, ${s.estTimeText}`}
              x={p.x}
              top={pct(p.y, H)}
              width={W}
            />
          </Fragment>
        );
      })}

      {decoAt(stops.length + 1, trophy)}
      <CandyNode
        variant="trophy"
        icon="🏆"
        label={`Finish: earn ${xpReward} XP`}
        onClick={onTrophyClick}
        at={{ left: pct(trophy.x, W), top: pct(trophy.y, H) }}
      />
      <NodeLabel name="Quest complete" subtitle={`+${xpReward} XP`} x={trophy.x} top={pct(trophy.y, H)} width={W} />
    </div>
  );
}
