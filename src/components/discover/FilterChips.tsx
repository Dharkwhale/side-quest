import { Chip } from "@/components/candy/Chip";
import { CATEGORIES, type Category } from "@/lib/tokens";

export interface FilterChipsProps {
  /** The chosen category, null for All, or undefined while unknown (nothing pressed). */
  selected: Category | null | undefined;
  onSelect?: (category: Category | null) => void;
}

const ENTRIES = Object.entries(CATEGORIES) as Array<[Category, (typeof CATEGORIES)[Category]]>;

/** All plus one chip per category, in an edge-to-edge swipeable row. */
export function FilterChips({ selected, onSelect }: FilterChipsProps) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3"
    >
      <Chip pressed={selected === null} onClick={onSelect && (() => onSelect(null))}>
        ✨ All
      </Chip>
      {ENTRIES.map(([key, c]) => (
        <Chip key={key} category={key} pressed={selected === key} onClick={onSelect && (() => onSelect(key))}>
          {c.icon} {c.label}
        </Chip>
      ))}
    </div>
  );
}
