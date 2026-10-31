"use client";

import { CITIES, type CityId } from "@/lib/tokens";

export type CitySelection = CityId | null;

const OPTIONS: Array<{ id: CitySelection; label: string; icon: string }> = [
  { id: null, label: "All", icon: "✨" },
  ...Object.entries(CITIES).map(([id, city]) => ({
    id: id as CityId,
    label: city.label,
    icon: city.icon,
  })),
];

/**
 * Compact city control (All · Lagos · Ibadan). Full-width segmented pill so
 * it reads as one control, not a third chip carousel.
 */
export function CitySegment({
  selected,
  onSelect,
}: {
  selected: CitySelection;
  onSelect?: (city: CitySelection) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filter by city"
      className="mb-3 grid grid-cols-3 gap-1 rounded-full border-3 border-white bg-card p-1 shadow-candy-edge"
    >
      {OPTIONS.map((option) => {
        const pressed = selected === option.id;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={pressed}
            disabled={!onSelect}
            onClick={onSelect ? () => onSelect(option.id) : undefined}
            className={`tap-target flex min-h-11 items-center justify-center gap-1 rounded-full px-2 pt-1 pb-0.5 text-candy-sm font-extrabold transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none ${
              pressed
                ? "bg-purple text-white shadow-candy-chip-on"
                : "bg-transparent text-ink/80 hover:bg-chip"
            }`}
          >
            <span aria-hidden="true">{option.icon}</span>
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
