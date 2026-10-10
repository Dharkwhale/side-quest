// Quest history: when a quest has ended for the player, and the split of My
// quests into what's coming up and what's past (PRD "Quest history and Run
// it back"). Worked out from GET /api/me, so the API needs no past list.

import type { MeResponse, QuestListItem } from "@/lib/api/types";

type Dated = Pick<QuestListItem, "scheduledAt" | "myCompletedAt">;

function startOfDay(date: Date): Date {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

/**
 * A scheduled quest has ended once its day is over (it stays live all of its
 * day, as on Discover); a self-paced one once this player has completed it.
 */
export function hasEnded(quest: Dated, now: Date = new Date()): boolean {
  if (quest.scheduledAt !== null) return new Date(quest.scheduledAt) < startOfDay(now);
  return quest.myCompletedAt !== null;
}

/** When the quest ended, for sorting: its date, or when the player finished it. */
export function endedAt(quest: Dated): number {
  return Date.parse(quest.scheduledAt ?? quest.myCompletedAt ?? "") || 0;
}

export interface MyQuestsSplit {
  created: QuestListItem[];
  joined: QuestListItem[];
  /** Ended quests from both lists, newest first. */
  past: QuestListItem[];
}

export function splitMyQuests(
  me: Pick<MeResponse, "createdQuests" | "joinedQuests">,
  now: Date = new Date(),
): MyQuestsSplit {
  const ended = (quest: QuestListItem) => hasEnded(quest, now);
  return {
    created: me.createdQuests.filter((quest) => !ended(quest)),
    joined: me.joinedQuests.filter((quest) => !ended(quest)),
    past: [...me.createdQuests, ...me.joinedQuests]
      .filter(ended)
      .sort((a, b) => endedAt(b) - endedAt(a)),
  };
}
