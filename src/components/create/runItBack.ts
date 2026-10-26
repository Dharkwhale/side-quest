// Run it back (PRD "Quest history and Run it back"): a past quest as a fresh
// Create draft. Pure, so the prefill rules are tested without a screen.

import type { QuestListItem } from "@/lib/api/types";
import type { CreateDraftFields } from "@/lib/stores/createDraft";
import { fromQuest, routeInput, toDraft } from "./questForm";

/**
 * The quest's live stops in order, each with its time and quest tip, plus
 * its name, plan, type, budget, duration, visibility and max players. The
 * date and WhatsApp link start empty. Archived stops are left out and counted.
 */
export function runItBackDraft(quest: QuestListItem): CreateDraftFields {
  const live = quest.stops.filter((qs) => qs.stop.status === "live");
  const stopIds = live.map((qs) => qs.stop.id);
  const values = fromQuest(quest);
  return {
    ...toDraft({ ...values, scheduledAt: "", whatsappUrl: "" }),
    stopIds,
    routeStops: routeInput(stopIds, quest.stops),
    basedOnQuestId: quest.id,
    droppedStops: quest.stops.length - live.length,
  };
}

/** The note on Create: "1 stop is no longer available". */
export function droppedStopsNote(count: number): string {
  return count === 1 ? "1 stop is no longer available" : `${count} stops are no longer available`;
}
