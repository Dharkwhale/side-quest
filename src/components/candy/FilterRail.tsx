import type { ReactNode } from "react";

/**
 * Labeled horizontal filter strip. Keeps chip rows scannable without
 * turning the first viewport into a control panel.
 */
export function FilterRail({
  label,
  groupLabel,
  children,
}: {
  label: string;
  /** Accessible name for the chip group; defaults to “Filter by {label}”. */
  groupLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-2.5">
      <p className="mb-1.5 text-candy-xs font-extrabold tracking-[0.08em] text-white/75 uppercase">
        {label}
      </p>
      <div
        role="group"
        aria-label={groupLabel ?? `Filter by ${label.toLowerCase()}`}
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5"
      >
        {children}
      </div>
    </div>
  );
}
