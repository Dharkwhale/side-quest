"use client";

import { CandyButton } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import { categoryVars } from "@/components/candy/vars";
import type { PublicPlayer, QuestDetail } from "@/lib/api/types";
import { FACE_COLOURS } from "@/lib/tokens";

export interface StartSheetProps {
  quest: QuestDetail;
  open: boolean;
  busy?: boolean;
  onClose: () => void;
  /** Joined player begins the route. */
  onStart?: () => void;
}

const TITLE_ID = "start-sheet-title";

function startedPlayers(quest: QuestDetail): PublicPlayer[] {
  return quest.players.filter((p) => p.startedAt !== null);
}

/**
 * Tapping the map Start node. Joined players can begin; everyone sees who
 * has already started so the group knows who is on the road.
 */
export function StartSheet({
  quest,
  open,
  busy = false,
  onClose,
  onStart,
}: StartSheetProps) {
  const joined = quest.myStatus === "joined";
  const alreadyStarted = quest.myStartedAt !== null;
  const started = startedPlayers(quest);
  const firstStop = quest.stops[0]?.stop.name;

  return (
    <Sheet open={open} onClose={onClose} labelledBy={TITLE_ID}>
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="grid size-13 flex-none place-items-center rounded-candy-banner bg-white text-candy-deco font-extrabold text-plum shadow-candy-tile"
          style={categoryVars(quest.category)}
        >
          ▶
        </div>
        <div>
          <h3 id={TITLE_ID} className="text-candy-2xl leading-[1.05] font-extrabold">
            {alreadyStarted ? "You’re on the road" : "Start the quest"}
          </h3>
          <div className="font-bold text-muted">
            {started.length === 0
              ? "Nobody has started yet"
              : `${started.length} of ${quest.playerCount} started`}
          </div>
        </div>
      </div>

      {started.length > 0 && (
        <ul aria-label="Players who started" className="mt-3.5 flex flex-wrap gap-2">
          {started.map((player, i) => (
            <li
              key={`${player.firstName}-${i}`}
              className="flex items-center gap-1.5 rounded-full bg-chip px-2.5 py-1 text-candy-sm font-extrabold"
            >
              <span
                className="grid size-6 place-items-center rounded-full border-2 border-white text-candy-xs"
                style={{ background: FACE_COLOURS[i % FACE_COLOURS.length] }}
                aria-hidden="true"
              >
                {player.avatarEmoji}
              </span>
              {player.firstName}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">
        {!joined
          ? "Join this quest first. Once you’re in, tap Start so friends know you’ve begun."
          : alreadyStarted
            ? firstStop
              ? `Head to stop 1: ${firstStop}. Friends can see you’ve started.`
              : "Friends can see you’ve started. Check in at each stop as you go."
            : firstStop
              ? `Ready? Tap Begin and friends will see you’ve started. Stop 1 is ${firstStop}.`
              : "Ready? Tap Begin and friends will see you’ve started."}
      </p>

      {joined && !alreadyStarted && onStart ? (
        <div className="grid gap-3">
          <CandyButton size="big" disabled={busy} onClick={onStart}>
            {busy ? "Starting…" : "Begin"}
          </CandyButton>
          <CandyButton variant="ghost" className="w-full" onClick={onClose} disabled={busy}>
            Not yet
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
