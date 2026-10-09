import type { ButtonHTMLAttributes } from "react";
import type { Category } from "@/lib/tokens";
import { categoryVars } from "./vars";

export interface CandyButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: category colour (purple by default). ghost: pale chip colour. gold: QP / suggest actions. */
  variant?: "primary" | "ghost" | "gold";
  /** small for inline actions, normal, or big (full width, for footers and forms). */
  size?: "small" | "normal" | "big";
  /** Colour for the primary variant. Omit to inherit --c / --d or fall back to purple. */
  category?: Category;
}

const BASE =
  "rounded-full border-none font-extrabold transition-transform duration-75 active:translate-y-0.75 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0";

const VARIANT = {
  primary: "bg-[var(--c,var(--purple))] text-white shadow-candy-btn text-shadow-candy-btn",
  ghost: "bg-chip text-ink shadow-candy-edge",
  gold: "bg-gold text-plum shadow-candy-btn",
} as const;

const SIZE = {
  small: "tap-target px-3.5 pt-1.5 pb-1 text-candy-md",
  normal: "px-5 pt-2.5 pb-2 text-candy-lg",
  big: "w-full px-5 pt-3.5 pb-2.75 text-candy-xl",
} as const;

/** The pill-shaped candy button that presses down 3 px on tap. */
export function CandyButton({
  variant = "primary",
  size = "normal",
  category,
  className = "",
  style,
  type = "button",
  ...rest
}: CandyButtonProps) {
  const vars =
    variant === "gold"
      ? { "--d": "var(--gold-d)" }
      : variant === "primary" && category
        ? categoryVars(category)
        : {};
  return (
    <button
      type={type}
      className={`${BASE} ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      style={{ ...vars, ...style }}
      {...rest}
    />
  );
}
