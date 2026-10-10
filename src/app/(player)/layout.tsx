import type { ReactNode } from "react";
import { Clouds } from "@/components/candy/Clouds";
import { BottomNav } from "@/components/shell/BottomNav";
import { PlayerHeader } from "@/components/shell/PlayerHeader";

/** The player frame: sky, header and bottom nav around one 440 px column. */
export default function PlayerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Clouds />
      <main className="relative z-1 mx-auto max-w-110 px-4 pt-4 pb-30">
        <PlayerHeader />
        {children}
      </main>
      <BottomNav />
    </>
  );
}
