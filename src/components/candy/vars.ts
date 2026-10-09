import type { CSSProperties } from "react";
import { CATEGORIES, type Category } from "@/lib/tokens";

/** Inline style setting --c / --d to a category's fill and shadow colours. */
export function categoryVars(category: Category): CSSProperties {
  const c = CATEGORIES[category];
  return { "--c": c.fill, "--d": c.shadow } as CSSProperties;
}

/** --c / --d set to gold, for the trophy and gold buttons. */
export const goldVars = { "--c": "var(--gold)", "--d": "var(--gold-d)" } as CSSProperties;
