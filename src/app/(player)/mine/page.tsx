import type { Metadata } from "next";
import { MyQuestsScreen } from "@/components/mine/MyQuestsScreen";

export const metadata: Metadata = { title: "My quests" };

export default function MyQuestsPage() {
  return (
    <>
      <h1 className="mt-4.5 text-[length:clamp(32px,10.5vw,var(--text-candy-title))] leading-none font-extrabold tracking-[-0.5px] text-white text-shadow-candy-title">
        My quests
      </h1>
      <p className="mt-1.5 mb-3.5 text-candy-lg font-semibold opacity-85">
        Quests you’ve built and quests you’ve joined.
      </p>
      <MyQuestsScreen />
    </>
  );
}
