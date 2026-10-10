import { MiniMap } from "@/components/candy/MiniMap";
import { categoryVars } from "@/components/candy/vars";
import type { StopView } from "@/lib/api/types";
import type { Category } from "@/lib/tokens";
import { CARD, CARD_TITLE, HINT, MINI_BUTTON } from "./styles";

export interface RouteCardProps {
  route: Pick<StopView, "id" | "name" | "areaName" | "icon">[];
  /** Colours the mini map and the stop circles. */
  category: Category;
  /** Stops are still loading, so the route can't be drawn yet. */
  loading?: boolean;
  onRemove: (id: string) => void;
  onMoveUp: (index: number) => void;
}

/** "Your route": a live mini map and the ordered stop list, as in createView(). */
export function RouteCard({ route, category, loading, onRemove, onMoveUp }: RouteCardProps) {
  return (
    <section className={CARD} style={categoryVars(category)} aria-labelledby="route-title">
      <h2 id="route-title" className={CARD_TITLE}>
        Your route
      </h2>
      {loading ? (
        <div
          role="status"
          className="mt-2.5 aspect-[320/74] w-full rounded-full bg-chip motion-safe:animate-pulse"
        >
          <span className="sr-only">Loading your route</span>
        </div>
      ) : route.length === 0 ? (
        <p className={HINT}>Tap stops below to add them. A quest needs 2 to 6 stops.</p>
      ) : (
        <>
          <MiniMap category={category} icons={route.map((s) => s.icon)} className="mt-2.5" />
          <ol className="mt-1.5">
            {route.map((stop, i) => (
              <li
                key={stop.id}
                className="flex items-center gap-2.5 border-t-2 border-dashed border-card-edge py-1.5"
              >
                <span
                  aria-hidden="true"
                  className="grid size-8.5 flex-none place-items-center rounded-full bg-[var(--c)] text-candy-mini"
                >
                  {stop.icon}
                </span>
                <span className="flex-1 leading-[1.15] font-bold">
                  {i + 1}. {stop.name}
                  <small className="block text-candy-sm font-semibold text-muted">
                    {stop.areaName}
                  </small>
                </span>
                {i > 0 && (
                  <button
                    type="button"
                    className={MINI_BUTTON}
                    aria-label={`Move ${stop.name} earlier`}
                    onClick={() => onMoveUp(i)}
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                )}
                <button
                  type="button"
                  className={MINI_BUTTON}
                  aria-label={`Remove ${stop.name}`}
                  onClick={() => onRemove(stop.id)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
