import type { Metadata } from "next";
import { QuestMapScreen } from "@/components/map/QuestMapScreen";

export const metadata: Metadata = { title: "Quest map" };

export default function QuestMapPage() {
  return (
    <>
      <h1 className="mt-4.5 text-[length:clamp(32px,10.5vw,var(--text-candy-title))] leading-none font-extrabold tracking-[-0.5px] text-white text-shadow-candy-title">
        The quest map
      </h1>
      <QuestMapScreen />
    </>
  );
}
