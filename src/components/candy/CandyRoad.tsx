export interface CandyRoadProps {
  /** SVG path data, from verticalCurve() or horizontalCurve(). */
  d: string;
  /** viewBox width in SVG units. */
  width: number;
  /** viewBox height in SVG units. */
  height: number;
}

const STROKE = { fill: "none", strokeLinecap: "round" } as const;

/** The candy road: shadow, edge, fill and white dashes over one path. */
export function CandyRoad({ d, width, height }: CandyRoadProps) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="block h-auto w-full"
    >
      <path d={d} {...STROKE} stroke="var(--road-shadow)" strokeWidth={36} transform="translate(0 6)" />
      <path d={d} {...STROKE} stroke="var(--path-edge)" strokeWidth={34} />
      <path d={d} {...STROKE} stroke="var(--path)" strokeWidth={26} />
      <path d={d} {...STROKE} stroke="#fff" strokeWidth={5} strokeDasharray="4 14" />
    </svg>
  );
}
