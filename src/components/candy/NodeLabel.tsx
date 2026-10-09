import { labelSide } from "./geometry";

export interface NodeLabelProps {
  /** Bold first line: the stop name. */
  name: string;
  /** Muted second line: area, time, credits. */
  subtitle?: string;
  /** Node centre x in SVG units; the label goes on the side away from the road. */
  x: number;
  /** Node centre y as a percentage of the map height. */
  top: string;
  /** Map width in SVG units. */
  width: number;
  /** Pale gold bubble, for a stop the viewer discovered. */
  mine?: boolean;
}

/** The white name bubble beside a map node. Decorative: the node carries the label. */
export function NodeLabel({ name, subtitle, x, top, width, mine }: NodeLabelProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute max-w-[44%] -translate-y-1/2 rounded-candy-label px-2.5 pt-1.25 pb-0.75 text-candy-sm leading-[1.15] font-extrabold text-plum shadow-candy-label ${mine ? "bg-label-mine" : "bg-white"}`}
      style={{ ...labelSide(x, width), top }}
    >
      {name}
      {subtitle && (
        <small className="block text-candy-2xs font-semibold text-label-muted">{subtitle}</small>
      )}
    </div>
  );
}
