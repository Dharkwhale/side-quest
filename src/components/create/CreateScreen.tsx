"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { confetti } from "@/components/candy/confetti";
import { useToast } from "@/components/candy/Toast";
import { requireAuth } from "@/lib/auth/requireAuth";
import { isApiError } from "@/lib/api/types";
import { useCreateQuest } from "@/lib/queries/quests";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { draftRouteInput, fromDraft, toDraft, toQuestInput, type QuestFormValues } from "./questForm";
import { droppedStopsNote } from "./runItBack";
import { BuilderSkeleton } from "./BuilderSkeleton";
import { QuestBuilder } from "./QuestBuilder";

export const PUBLISHED_MESSAGE = "Quest published";

const noSubscribe = () => () => {};

/**
 * The Create tab. The draft lives in localStorage, which the server can't
 * read, so the server (and the first client render) show placeholders.
 */
export function CreateScreen() {
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  return mounted ? <CreateForm /> : <BuilderSkeleton label="Loading your draft" />;
}

function CreateForm() {
  const router = useRouter();
  const toast = useToast();
  const create = useCreateQuest();
  const stopIds = useCreateDraft((s) => s.stopIds);
  const addStop = useCreateDraft((s) => s.addStop);
  const removeStop = useCreateDraft((s) => s.removeStop);
  const moveStopUp = useCreateDraft((s) => s.moveStopUp);
  const setFields = useCreateDraft((s) => s.setFields);
  const reset = useCreateDraft((s) => s.reset);
  const droppedStops = useCreateDraft((s) => s.droppedStops);
  // Read once: after that the form owns the values and writes them back.
  const [defaultValues] = useState(() => fromDraft(useCreateDraft.getState()));

  async function publish(values: QuestFormValues, route: string[]) {
    if (!requireAuth(router)) return;
    try {
      const { routeStops, basedOnQuestId } = useCreateDraft.getState();
      const quest = await create.mutateAsync({
        ...toQuestInput(values, draftRouteInput(route, routeStops)),
        basedOnQuestId,
      });
      reset();
      confetti();
      toast(PUBLISHED_MESSAGE);
      router.push(`/quests/${quest.id}`);
    } catch (error) {
      return isApiError(error) && error.code === "VALIDATION"
        ? error.message
        : "Couldn’t publish your quest. Try again.";
    }
  }

  return (
    <>
      {droppedStops > 0 && (
        <p
          role="status"
          className="mb-3 rounded-candy-label border-3 border-white bg-card px-3.5 pt-2.5 pb-2 text-candy-md font-bold shadow-candy-edge"
        >
          <span aria-hidden="true">🚧</span> {droppedStopsNote(droppedStops)}
        </p>
      )}
      <QuestBuilder
      stopIds={stopIds}
      onAddStop={addStop}
      onRemoveStop={removeStop}
      onMoveStopUp={moveStopUp}
      defaultValues={defaultValues}
      onValuesChange={(values) => setFields(toDraft(values))}
      submitLabel="Publish quest"
      submittingLabel="Publishing…"
      onSubmit={publish}
      />
    </>
  );
}
