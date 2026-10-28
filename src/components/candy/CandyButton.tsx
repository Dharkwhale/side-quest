import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties } from "react";
import Link, { type LinkProps } from "next/link";
import type { Category } from "@/lib/tokens";
import { categoryVars } from "./vars";

interface CandyStyleProps {
  /** primary: category colour (purple by default). ghost: pale chip colour. gold: QP / suggest actions. */
  variant?: "primary" | "ghost" | "gold";
  /** small for inline actions, normal, or big (full width, for footers and forms). */
  size?: "small" | "normal" | "big";
  /** Colour for the primary variant. Omit to inherit --c / --d or fall back to purple. */
  category?: Category;
}

export interface CandyButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    CandyStyleProps {}

export interface CandyLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">,
    CandyStyleProps {
  href: LinkProps["href"];
}

export interface CandyAnchorProps
  extends AnchorHTMLAttributes<HTMLAnchorElement>,
    CandyStyleProps {
  href: string;
}

const BASE =
  "inline-block rounded-full border-none text-center font-extrabold no-underline transition-transform duration-75 active:translate-y-0.75 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0";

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

function candyStyle({ variant = "primary", size = "normal", category }: CandyStyleProps) {
  const vars: CSSProperties =
    variant === "gold"
      ? ({ "--d": "var(--gold-d)" } as CSSProperties)
      : variant === "primary" && category
        ? categoryVars(category)
        : {};
  return { className: `${BASE} ${VARIANT[variant]} ${SIZE[size]}`, vars };
}

/** The pill-shaped candy button that presses down 3 px on tap. */
export function CandyButton({
  variant,
  size,
  category,
  className = "",
  style,
  type = "button",
  ...rest
}: CandyButtonProps) {
  const candy = candyStyle({ variant, size, category });
  return (
    <button
      type={type}
      className={`${candy.className} ${className}`}
      style={{ ...candy.vars, ...style }}
      {...rest}
    />
  );
}

/** A link that looks like a CandyButton, for actions that navigate. */
export function CandyLink({
  variant,
  size,
  category,
  className = "",
  style,
  ...rest
}: CandyLinkProps) {
  const candy = candyStyle({ variant, size, category });
  return (
    <Link
      className={`${candy.className} ${className}`}
      style={{ ...candy.vars, ...style }}
      {...rest}
    />
  );
}

/** An external link that looks like a CandyButton. Defaults to a new tab. */
export function CandyAnchor({
  variant,
  size,
  category,
  className = "",
  style,
  target = "_blank",
  rel,
  ...rest
}: CandyAnchorProps) {
  const candy = candyStyle({ variant, size, category });
  return (
    <a
      className={`${candy.className} ${className}`}
      style={{ ...candy.vars, ...style }}
      {...rest}
      target={target}
      // Keep noopener on new tabs; same-tab OAuth (Google) must not force _blank.
      rel={target === "_blank" ? (rel ?? "noopener noreferrer") : rel}
    />
  );
}
