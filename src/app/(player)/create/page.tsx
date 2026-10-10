import type { Metadata } from "next";
import { CreateScreen } from "@/components/create/CreateScreen";

export const metadata: Metadata = { title: "Create a quest" };

export default function CreatePage() {
  return (
    <>
      <h1 className="mt-4.5 text-[length:clamp(32px,10.5vw,var(--text-candy-title))] leading-none font-extrabold tracking-[-0.5px] text-white text-shadow-candy-title">
        Create a quest
      </h1>
      <p className="mt-1.5 mb-3.5 text-candy-lg font-semibold opacity-85">
        Build a route from stops on the quest map, then publish it for other players.
      </p>
      <CreateScreen />
    </>
  );
}
