"use client";

import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import { goldVars } from "@/components/candy/vars";
import type { QuestDetail } from "@/lib/api/types";

export interface TrophySheetProps {
  quest: QuestDetail;
  open: boolean;
  onClose: () => void;
}

const TITLE_ID = "trophy-sheet-title";

/**
 * The finish line. Once the player has completed the quest it celebrates
 * the XP earned; before that it explains how to get there.
 */
export function TrophySheet({ quest, open, onClose }: TrophySheetProps) {
  const xp = quest.level * 100;
  const complete = quest.myCompletedAt !== null;

  return (
    <Sheet open={open} onClose={onClose} labelledBy={TITLE_ID}>
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="grid size-13 flex-none place-items-center rounded-candy-banner bg-[var(--c)] text-candy-deco shadow-candy-tile"
          style={goldVars}
        >
          🏆
        </div>
        <div>
          <h3 id={TITLE_ID} className="text-candy-2xl leading-[1.05] font-extrabold">
            Quest complete
          </h3>
          <div className="font-bold text-muted">{complete ? `+${xp} XP earned` : "The finish line"}</div>
        </div>
      </div>
      <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">
        {complete
          ? `You checked in at all ${quest.stops.length} stops of ${quest.title}. That’s ${xp} XP on top of your check-ins.`
          : `Check in at all ${quest.stops.length} stops to finish. You earn ${xp} XP.`}
      </p>
      {complete ? (
        <div className="grid gap-3">
          <CandyLink href="/discover" size="big">
            Find your next quest
          </CandyLink>
          <CandyButton variant="ghost" className="w-full" onClick={onClose}>
            Back to the map
          </CandyButton>
        </div>
      ) : (
        <CandyButton size="big" onClick={onClose}>
          Got it
        </CandyButton>
      )}
    </Sheet>
  );
}
