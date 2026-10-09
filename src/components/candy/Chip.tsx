import type { ButtonHTMLAttributes } from "react";
import type { Category } from "@/lib/tokens";
import { categoryVars } from "./vars";

export interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> {
  /** Whether the chip is selected; sets aria-pressed and fills it with colour. */
  pressed: boolean;
  /** Colour when pressed. Omit for purple (the "All" chip). */
  category?: Category;
  /** small is the tighter chip used inside forms. */
  size?: "normal" | "small";
}

const SIZE = {
  normal: "px-3.5 pt-1.75 pb-1.25 text-candy-md",
  small: "px-3 pt-1.25 pb-0.75 text-candy-sm",
} as const;

/** A filter / choice toggle chip. */
export function Chip({
  pressed,
  category,
  size = "normal",
  className = "",
  style,
  type = "button",
  ...rest
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={`tap-target flex-none rounded-full border-none font-bold ${SIZE[size]} ${
        pressed
          ? "bg-[var(--c,var(--purple))] text-white shadow-candy-chip-on"
          : "bg-card text-ink shadow-candy-edge"
      } ${className}`}
      style={{ ...(category ? categoryVars(category) : {}), ...style }}
      {...rest}
    />
  );
}
