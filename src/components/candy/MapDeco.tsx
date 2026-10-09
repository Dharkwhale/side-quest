import { pct, type Point } from "./geometry";

export interface MapDecoProps {
  /** The emoji. */
  emoji: string;
  /** Centre in SVG units. */
  at: Point;
  /** Map size in SVG units. */
  width: number;
  height: number;
}

/** A decorative emoji beside the road. Hidden from assistive tech. */
export function MapDeco({ emoji, at, width, height }: MapDecoProps) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-candy-deco opacity-80"
      style={{ left: pct(at.x, width), top: pct(at.y, height) }}
    >
      {emoji}
    </span>
  );
}
