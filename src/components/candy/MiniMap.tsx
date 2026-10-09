import { CATEGORIES, type Category } from "@/lib/tokens";
import { MINI_HEIGHT, MINI_WIDTH, horizontalCurve, miniLayout } from "./geometry";

export interface MiniMapProps {
  /** Colours the stop circles. */
  category: Category;
  /** One emoji per stop, in route order. A gold trophy is added at the end. */
  icons: readonly string[];
  /** Extra classes, e.g. margins inside a card. */
  className?: string;
}

const STROKE = { fill: "none", strokeLinecap: "round" } as const;

/** The 320 × 74 horizontal route preview for cards and the Create screen. */
export function MiniMap({ category, icons, className = "" }: MiniMapProps) {
  const c = CATEGORIES[category];
  const points = miniLayout(icons.length).map((p, k) => ({
    ...p,
    icon: k < icons.length ? icons[k] : "🏆",
    end: k === icons.length,
  }));
  const d = horizontalCurve(points);

  return (
    <svg
      viewBox={`0 0 ${MINI_WIDTH} ${MINI_HEIGHT}`}
      aria-hidden="true"
      className={`block h-auto w-full ${className}`}
    >
      <path d={d} {...STROKE} stroke="var(--path-edge)" strokeWidth={14} />
      <path d={d} {...STROKE} stroke="var(--path)" strokeWidth={9} />
      <path d={d} {...STROKE} stroke="#fff" strokeWidth={2.5} strokeDasharray="3 7" />
      {points.map((p, k) => (
        <g key={k}>
          <circle cx={p.x} cy={p.y + 3} r={16} fill={p.end ? "var(--gold-d)" : c.shadow} />
          <circle cx={p.x} cy={p.y} r={16} fill={p.end ? "var(--gold)" : c.fill} stroke="#fff" strokeWidth={3} />
          <ellipse cx={p.x - 5} cy={p.y - 7} rx={5} ry={3} fill="#fff" opacity={0.6} />
          <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={14}>
            {p.icon}
          </text>
        </g>
      ))}
    </svg>
  );
}
