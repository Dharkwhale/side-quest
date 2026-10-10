import { categoryVars } from "@/components/candy/vars";
import { SUGGESTION_QP } from "@/lib/api/schemas";
import type { StopSuggestion, SuggestionStatus } from "@/lib/api/types";
import { CATEGORIES, areaName } from "@/lib/tokens";

const STATUS: Record<SuggestionStatus, { icon: string; label: string; className: string }> = {
  pending: { icon: "⏳", label: "Waiting for review", className: "bg-chip" },
  approved: {
    icon: "✅",
    label: `Approved, +${SUGGESTION_QP} QP`,
    className: "bg-status-ok text-status-ok-ink",
  },
  rejected: { icon: "✖️", label: "Not added", className: "bg-status-no text-status-no-ink" },
};

/** The player's own suggestions and where each one stands. */
export function MySuggestions({ suggestions }: { suggestions: readonly StopSuggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <section
      aria-labelledby="my-suggestions"
      className="mb-4.5 rounded-candy-card border-3 border-white bg-card px-3.5 pt-3.5 pb-3 shadow-candy-card"
    >
      <h2 id="my-suggestions" className="m-0 text-candy-h2 leading-[1.05] font-extrabold">
        Your suggestions
      </h2>
      <ul className="mt-2">
        {suggestions.map((s) => {
          const status = STATUS[s.status];
          return (
            <li
              key={s.id}
              className="flex items-center gap-2.5 border-t-2 border-dashed border-card-edge py-2"
            >
              <span
                aria-hidden="true"
                className="grid size-8.5 flex-none place-items-center rounded-full bg-[var(--c)] text-candy-sugg"
                style={categoryVars(s.category)}
              >
                {CATEGORIES[s.category].icon}
              </span>
              <span className="min-w-0 flex-1 leading-[1.15] font-bold">
                {s.name}
                <small className="block font-semibold text-muted">
                  {areaName(s.areaId)}
                </small>
              </span>
              <span
                className={`rounded-candy-status px-2 pt-1 pb-0.5 text-right text-candy-xs leading-[1.2] font-extrabold ${status.className}`}
              >
                <span aria-hidden="true">{status.icon}</span> {status.label}
                {s.status === "rejected" && s.rejectReason && (
                  <small className="block font-semibold">{s.rejectReason}</small>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
