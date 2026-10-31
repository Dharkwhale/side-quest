"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CandyButton } from "@/components/candy/CandyButton";
import { CitySegment } from "@/components/candy/CitySegment";
import { WorldMap } from "@/components/candy/WorldMap";
import { SUGGESTION_QP } from "@/lib/api/schemas";
import {
  filterRegionsByCity,
  filterStopsByCity,
  parseCity,
  type CitySelection,
} from "@/lib/filters";
import { useMe } from "@/lib/queries/me";
import { useRegions, useStops } from "@/lib/queries/stops";
import { APP_NAME, CITIES } from "@/lib/tokens";
import { MySuggestions } from "./MySuggestions";
import { PlaceSheet } from "./PlaceSheet";
import { SuggestSheet } from "./SuggestSheet";

type OpenSheet = { kind: "stop"; id: string } | { kind: "suggest" } | null;

const NOTICE =
  "rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** The Quest map tab: every live stop, your suggestions, and Suggest a stop. */
export function QuestMapScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const city = parseCity(searchParams.get("city"));

  const writeMapCity = (next: CitySelection) => {
    router.replace(next ? `${pathname}?city=${next}` : pathname, { scroll: false });
  };
  const stops = useStops();
  const regions = useRegions();
  const me = useMe();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const viewerHandle = me.data?.user.handle;
  const suggest = () => setSheet({ kind: "suggest" });
  const close = () => setSheet(null);

  const visibleStops = filterStopsByCity(stops.data ?? [], city);
  const found = viewerHandle
    ? visibleStops.filter((s) => s.discoveredByHandle === viewerHandle).length
    : 0;
  const openStop =
    sheet?.kind === "stop" ? visibleStops.find((s) => s.id === sheet.id) : undefined;
  const worldRegions = filterRegionsByCity(regions.data ?? [], city).map((region) => ({
    id: region.id,
    name: region.name,
    icon: region.icon,
    areas: region.areas.map((a) => a.name),
  }));
  const placeLabel = city ? CITIES[city].label : "Lagos & Ibadan";

  return (
    <>
      <p className="mt-1.5 mb-3 text-candy-lg font-semibold opacity-85">
        {stops.isSuccess
          ? `${visibleStops.length} stops across ${placeLabel}, checked by the ${APP_NAME} team.`
          : `Stops across ${placeLabel}, checked by the ${APP_NAME} team.`}
        {found > 0 && ` You discovered ${found}.`}
      </p>

      <CitySegment selected={city} onSelect={writeMapCity} />

      <div className="mb-3 flex items-center gap-3 rounded-candy-promo border-3 border-dashed border-gold-d bg-card px-3.5 py-3 leading-[1.3] font-semibold">
        <div aria-hidden="true" className="text-candy-promo">
          📍
        </div>
        <div>
          <b className="font-extrabold">Know a spot that should be here?</b>
          <br />
          Suggest it. If the team adds it, you earn {SUGGESTION_QP} QP and your name goes on the
          stop.
        </div>
      </div>
      <CandyButton variant="gold" size="big" className="mb-4.5" onClick={suggest}>
        Suggest a stop
      </CandyButton>

      {me.data && <MySuggestions suggestions={me.data.suggestions} />}

      {stops.isPending ? (
        <div
          role="status"
          className="world-map-bg aspect-[360/900] rounded-candy-world border-4 border-white shadow-candy-world motion-safe:animate-pulse"
        >
          <span className="sr-only">Loading the map</span>
        </div>
      ) : stops.isError ? (
        <div role="alert" className={NOTICE}>
          <div aria-hidden="true" className="text-candy-empty">
            😵
          </div>
          <h2 className="text-candy-h2 font-extrabold">Couldn’t load the map</h2>
          <p className="mt-1.5 mb-4 font-semibold text-muted">
            Check your connection and try again.
          </p>
          <CandyButton onClick={() => stops.refetch()} disabled={stops.isFetching}>
            {stops.isFetching ? "Retrying…" : "Retry"}
          </CandyButton>
        </div>
      ) : visibleStops.length === 0 ? (
        <div className={NOTICE}>
          <div aria-hidden="true" className="text-candy-empty">
            🗺️
          </div>
          <h2 className="text-candy-h2 font-extrabold">No stops yet</h2>
          <p className="mt-1.5 mb-4 font-semibold text-muted">
            Know a good spot? Suggest the first one.
          </p>
          <CandyButton variant="gold" onClick={suggest}>
            Suggest a stop
          </CandyButton>
        </div>
      ) : (
        <WorldMap
          stops={visibleStops}
          regions={worldRegions}
          viewerHandle={viewerHandle}
          onStopClick={(stop) => setSheet({ kind: "stop", id: stop.id })}
        />
      )}

      <button
        type="button"
        aria-label="Suggest a stop"
        onClick={suggest}
        className="fixed right-[max(16px,calc(50%-204px))] bottom-[calc(96px+env(safe-area-inset-bottom,0px))] z-6 grid size-15.5 place-items-center rounded-full border-4 border-white bg-gold text-candy-fab leading-none font-extrabold text-plum shadow-candy-fab transition-transform duration-75 active:translate-y-0.75"
      >
        <span aria-hidden="true">＋</span>
      </button>

      <PlaceSheet stop={openStop} viewerHandle={viewerHandle} onClose={close} />
      <SuggestSheet open={sheet?.kind === "suggest"} onClose={close} />
    </>
  );
}
