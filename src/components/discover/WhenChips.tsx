"use client";

import { Chip } from "@/components/candy/Chip";
import { FilterRail } from "@/components/candy/FilterRail";
import { WHEN_PRESETS, type WhenId } from "@/lib/tokens";

export type WhenSelection = WhenId;

const ENTRIES = Object.entries(WHEN_PRESETS) as Array<[WhenId, (typeof WHEN_PRESETS)[WhenId]]>;

/** Discover date presets as a swipeable chip row. */
export function WhenChips({
  selected,
  onSelect,
}: {
  selected: WhenSelection;
  onSelect?: (when: WhenSelection) => void;
}) {
  return (
    <FilterRail label="When" groupLabel="Filter by date">
      {ENTRIES.map(([id, preset]) => (
        <Chip
          key={id}
          size="small"
          pressed={selected === id}
          onClick={onSelect && (() => onSelect(id))}
        >
          {preset.label}
        </Chip>
      ))}
    </FilterRail>
  );
}
