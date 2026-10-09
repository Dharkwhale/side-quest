// Map geometry, ported from docs/prototype.html (curve(), miniMap(),
// bigMap(), placesMap(), lblPos()). Pure functions in SVG user units, so the
// SVG road and the HTML nodes laid over it share one coordinate system.

export interface Point {
  x: number;
  y: number;
}

/** A node on a map, with where its decoration emoji sits. */
export interface MapPoint extends Point {
  deco: Point;
}

/** Width of the quest route and the quest map, in SVG units. */
export const MAP_WIDTH = 360;

/** Horizontal centre of the map; the road starts here. */
const MAP_CENTRE = MAP_WIDTH / 2;

/** How far a label sits from its node's centre. */
const LABEL_GAP = 42;

const ROUTE_XS = [120, 250, 105, 255, 120, 245] as const;
const ROUTE_STEP = 128;
const ROUTE_TOP = 70;

const WORLD_XS = [110, 250, 120, 240, 100, 260] as const;
const WORLD_TOP = 60;
const WORLD_AFTER_BANNER = 84;
const WORLD_STEP = 104;

export const MINI_WIDTH = 320;
export const MINI_HEIGHT = 74;
const MINI_INSET = 24;

/** `v` as a percentage of `total`, to 2 decimal places: pct(90, 360) is "25.00%". */
export function pct(v: number, total: number): string {
  return `${((v / total) * 100).toFixed(2)}%`;
}

/** A road through points top to bottom: each segment bends at the mid y. */
export function verticalCurve(points: readonly Point[]): string {
  if (points.length === 0) return "";
  let d = `M${points[0].x} ${points[0].y}`;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1];
    const b = points[k];
    const m = (a.y + b.y) / 2;
    d += ` C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}`;
  }
  return d;
}

/** A road through points left to right: each segment bends at the mid x. */
export function horizontalCurve(points: readonly Point[]): string {
  if (points.length === 0) return "";
  let d = `M${points[0].x} ${points[0].y}`;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1];
    const b = points[k];
    const m = (a.x + b.x) / 2;
    d += ` C${m} ${a.y} ${m} ${b.y} ${b.x} ${b.y}`;
  }
  return d;
}

export interface RouteLayout {
  width: number;
  height: number;
  start: MapPoint;
  stops: MapPoint[];
  trophy: MapPoint;
}

function routePoint(k: number): MapPoint {
  const x = k === 0 ? MAP_CENTRE : ROUTE_XS[(k - 1) % ROUTE_XS.length];
  const y = ROUTE_TOP + k * ROUTE_STEP;
  return { x, y, deco: { x: x < MAP_CENTRE ? 300 : 55, y: y + 52 } };
}

/** The vertical quest route: Start, `stopCount` stops, then the trophy. */
export function routeLayout(stopCount: number): RouteLayout {
  const total = stopCount + 2;
  return {
    width: MAP_WIDTH,
    height: total * ROUTE_STEP + 30,
    start: routePoint(0),
    stops: Array.from({ length: stopCount }, (_, i) => routePoint(i + 1)),
    trophy: routePoint(total - 1),
  };
}

export interface WorldLayout {
  width: number;
  height: number;
  /** Where the road begins, above the first banner. */
  roadStart: Point;
  /** One banner per group, centred horizontally. */
  banners: { y: number }[];
  /** Node positions per group, in the same order as the input. */
  items: MapPoint[][];
}

/**
 * The all-stops quest map. Each group is a region banner followed by its
 * stops; x cycles across all stops, not per group. Pass non-empty groups.
 */
export function worldLayout(groupSizes: readonly number[]): WorldLayout {
  let y = WORLD_TOP;
  let k = 0;
  const banners: { y: number }[] = [];
  const items: MapPoint[][] = [];
  for (const size of groupSizes) {
    banners.push({ y });
    y += WORLD_AFTER_BANNER;
    const group: MapPoint[] = [];
    for (let i = 0; i < size; i++) {
      const x = WORLD_XS[k % WORLD_XS.length];
      group.push({ x, y, deco: { x: x < MAP_CENTRE ? 300 : 60, y: y + 40 } });
      k++;
      y += WORLD_STEP;
    }
    items.push(group);
  }
  return {
    width: MAP_WIDTH,
    height: y - 30,
    roadStart: { x: MAP_CENTRE, y: 20 },
    banners,
    items,
  };
}

/** The card mini map: `stopCount` stops then the trophy, zig-zagging. */
export function miniLayout(stopCount: number): Point[] {
  const n = stopCount + 1;
  const step = n > 1 ? (MINI_WIDTH - MINI_INSET * 2) / (n - 1) : 0;
  return Array.from({ length: n }, (_, k) => ({
    x: MINI_INSET + k * step,
    y: k % 2 ? 52 : 22,
  }));
}

/** Label placement on the side of the node facing away from the road. */
export function labelSide(
  x: number,
  width: number,
): { left: string } | { right: string } {
  return x < width / 2
    ? { left: pct(x + LABEL_GAP, width) }
    : { right: pct(width - x + LABEL_GAP, width) };
}
