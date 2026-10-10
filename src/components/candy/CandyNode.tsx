import type { CSSProperties, ReactNode } from "react";
import type { Category } from "@/lib/tokens";
import { categoryVars, goldVars } from "./vars";

export type CandyNodeVariant = "stop" | "start" | "trophy" | "partner" | "done" | "pending";

export interface CandyNodeProps {
  /**
   * stop: category colour, numbered when `number` is set.
   * start: 72 px white "Start" circle.
   * trophy: gold.
   * partner: gold border, white outer ring and a 💎 badge.
   * done: green ✓ badge in place of the number.
   * pending: amber ⏳ badge, for a check-in waiting for an admin.
   */
  variant?: CandyNodeVariant;
  /** md is 66 px (quest route), sm is 56 px (quest map). Ignored for start. */
  size?: "md" | "sm";
  /** Fill colour. Omit to inherit --c / --d from a parent (the map). */
  category?: Category;
  /** Emoji shown in the node. Ignored for start. */
  icon?: ReactNode;
  /** Number badge at the top right (stop variant). */
  number?: number;
  /** Shows a gold "New" badge (a stop a player discovered). */
  isNew?: boolean;
  /** Accessible name. Always required, so every node is announced. */
  label: string;
  /** When given, the node is a button; otherwise a labelled image. */
  onClick?: () => void;
  /** Centre the node at these percentages of its positioned parent. */
  at?: { left: string; top: string };
  /** Plays the prototype's pop-in animation once. */
  pop?: boolean;
}

const SIZE = {
  md: "size-16.5 text-candy-node",
  sm: "size-14 text-candy-node-sm",
} as const;

const BADGE =
  "absolute -top-2 -right-2 grid h-6.5 min-w-6.5 place-items-center rounded-full px-1.25 text-candy-xs font-extrabold text-plum shadow-candy-badge";

function Badge({ variant, number, isNew }: Pick<CandyNodeProps, "variant" | "number" | "isNew">) {
  if (variant === "done") {
    return (
      <span aria-hidden="true" className={`${BADGE} border-2 border-white bg-done text-white`}>
        ✓
      </span>
    );
  }
  if (variant === "pending") {
    return (
      <span aria-hidden="true" className={`${BADGE} border-2 border-white bg-pending`}>
        ⏳
      </span>
    );
  }
  if (variant === "partner") {
    return <span aria-hidden="true" className={`${BADGE} bg-gold`}>💎</span>;
  }
  if (isNew) {
    return <span aria-hidden="true" className={`${BADGE} bg-gold`}>New</span>;
  }
  if (number !== undefined) {
    return <span aria-hidden="true" className={`${BADGE} bg-white`}>{number}</span>;
  }
  return null;
}

/** A round candy map node: stop, Start, trophy, partner, done or pending. */
export function CandyNode({
  variant = "stop",
  size = "md",
  category,
  icon,
  number,
  isNew,
  label,
  onClick,
  at,
  pop,
}: CandyNodeProps) {
  const isStart = variant === "start";
  const look = isStart
    ? "size-18 bg-white text-candy-md font-extrabold text-plum shadow-candy-start"
    : `${SIZE[size]} candy-node ${variant === "partner" ? "candy-node-partner" : ""}`;
  const place = at
    ? "absolute -translate-x-1/2 -translate-y-1/2 active:translate-y-[calc(-50%+3px)]"
    : "relative active:translate-y-0.75";

  const className = [
    "grid place-items-center rounded-full border-4 border-white p-0 leading-none",
    look,
    place,
    pop ? "animate-pop motion-reduce:animate-none" : "",
  ].join(" ");

  const style: CSSProperties = {
    ...(variant === "trophy" ? goldVars : category ? categoryVars(category) : {}),
    ...(at ?? {}),
  };

  const content = (
    <>
      {isStart ? "Start" : <span aria-hidden="true">{icon}</span>}
      {!isStart && <Badge variant={variant} number={number} isNew={isNew} />}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={className} style={style} aria-label={label} onClick={onClick}>
        {content}
      </button>
    );
  }
  return (
    <div role="img" className={className} style={style} aria-label={label}>
      {content}
    </div>
  );
}
