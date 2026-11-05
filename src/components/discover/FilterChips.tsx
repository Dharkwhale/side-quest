import { Chip } from "@/components/candy/Chip";
import { CATEGORIES, type Category } from "@/lib/tokens";

export interface FilterChipsProps {
  /** The chosen category, null for All, or undefined while unknown (nothing pressed). */
  selected: Category | null | undefined;
  onSelect?: (category: Category | null) => void;
  /**
   * When true, render only the chip buttons (parent supplies the scroll rail).
   * Used under Discover’s labeled FilterRail.
   */
  bare?: boolean;
  /** small fits tighter rails (Create pick-stops). */
  size?: "normal" | "small";
}

const ENTRIES = Object.entries(CATEGORIES) as Array<[Category, (typeof CATEGORIES)[Category]]>;

/** All plus one chip per category, in an edge-to-edge swipeable row. */
export function FilterChips({
  selected,
  onSelect,
  bare = false,
  size = "normal",
}: FilterChipsProps) {
  const chips = (
    <>
      <Chip
        size={size}
        pressed={selected === null}
        onClick={onSelect && (() => onSelect(null))}
      >
        ✨ All
      </Chip>
      {ENTRIES.map(([key, c]) => (
        <Chip
          key={key}
          size={size}
          category={key}
          pressed={selected === key}
          onClick={onSelect && (() => onSelect(key))}
        >
          {c.icon} {c.label}
        </Chip>
      ))}
    </>
  );

  if (bare) return chips;

  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3"
    >
      {chips}
    </div>
  );
}
