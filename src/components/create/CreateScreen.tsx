"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { confetti } from "@/components/candy/confetti";
import { useToast } from "@/components/candy/Toast";
import { isApiError } from "@/lib/api/types";
import { useCreateQuest } from "@/lib/queries/quests";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { fromDraft, routeInput, toDraft, toQuestInput, type QuestFormValues } from "./questForm";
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
  // Read once: after that the form owns the values and writes them back.
  const [defaultValues] = useState(() => fromDraft(useCreateDraft.getState()));

  async function publish(values: QuestFormValues, route: string[]) {
    try {
      const quest = await create.mutateAsync(toQuestInput(values, routeInput(route)));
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
  );
}
