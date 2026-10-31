import type { Metadata } from "next";
import { Suspense } from "react";
import { QuestMapScreen } from "@/components/map/QuestMapScreen";

export const metadata: Metadata = { title: "Quest map" };

export default function QuestMapPage() {
  return (
    <>
      <h1 className="mt-4.5 text-[length:clamp(32px,10.5vw,var(--text-candy-title))] leading-none font-extrabold tracking-[-0.5px] text-white text-shadow-candy-title">
        The quest map
      </h1>
      <Suspense
        fallback={
          <div
            role="status"
            className="mt-3 world-map-bg aspect-[360/900] rounded-candy-world border-4 border-white shadow-candy-world motion-safe:animate-pulse"
          >
            <span className="sr-only">Loading the map</span>
          </div>
        }
      >
        <QuestMapScreen />
      </Suspense>
    </>
  );
}
