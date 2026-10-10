"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import { useToast } from "@/components/candy/Toast";
import { QUEST_STOPS_MAX } from "@/lib/api/schemas";
import { isApiError, type QuestDetail } from "@/lib/api/types";
import { useDeleteQuest, useQuest, useUpdateQuest } from "@/lib/queries/quests";
import { BuilderSkeleton } from "./BuilderSkeleton";
import { QuestBuilder } from "./QuestBuilder";
import { fromQuest, routeInput, toQuestInput, type QuestFormValues } from "./questForm";

export const UPDATED_MESSAGE = "Quest updated";
export const DELETED_MESSAGE = "Quest deleted";

const NOTICE =
  "rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** Edit a quest: the creator only, and only while nobody else has joined. */
export function EditQuestScreen({ id }: { id: string }) {
  const quest = useQuest(id);
  const router = useRouter();
  // Once deleted, the quest's query empties; hold the skeleton until we've left.
  const [deleting, setDeleting] = useState(false);

  function back() {
    if (window.history.length > 1) router.back();
    else router.push(`/quests/${id}`);
  }

  return (
    <>
      <div className="flex items-center gap-3 px-4">
        <button
          type="button"
          aria-label="Back"
          onClick={back}
          className="grid size-11.5 flex-none place-items-center rounded-full border-3 border-white bg-card text-candy-icon-sm font-extrabold shadow-candy-edge"
        >
          ←
        </button>
        <h1 className="text-[length:clamp(28px,8.7vw,var(--text-candy-hero))] leading-none font-extrabold text-white text-shadow-candy-title">
          Edit quest
        </h1>
      </div>

      <div className="mt-4.5 px-4">
        {quest.data ? (
          quest.data.canEdit ? (
            <EditForm quest={quest.data} onDeleting={setDeleting} />
          ) : (
            <Locked quest={quest.data} />
          )
        ) : quest.isPending || deleting ? (
          <BuilderSkeleton label="Loading the quest" />
        ) : (
          <LoadError
            notFound={isApiError(quest.error) && quest.error.code === "NOT_FOUND"}
            retrying={quest.isFetching}
            onRetry={() => quest.refetch()}
          />
        )}
      </div>
    </>
  );
}

function Locked({ quest }: { quest: QuestDetail }) {
  return (
    <div role="alert" className={NOTICE}>
      <div aria-hidden="true" className="text-candy-empty">
        🔒
      </div>
      <h2 className="text-candy-h2 font-extrabold">This quest can’t be edited</h2>
      <p className="mt-1.5 mb-4 font-semibold text-muted">
        {quest.isCreator
          ? "Someone has joined, so the route and details are locked."
          : "Only the player who built it can edit it."}
      </p>
      <CandyLink href={`/quests/${quest.id}`}>Back to the quest</CandyLink>
    </div>
  );
}

function LoadError({
  notFound,
  retrying,
  onRetry,
}: {
  notFound: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className={NOTICE}>
      <div aria-hidden="true" className="text-candy-empty">
        {notFound ? "🧭" : "😵"}
      </div>
      <h2 className="text-candy-h2 font-extrabold">
        {notFound ? "Quest not found" : "Couldn’t load this quest"}
      </h2>
      <p className="mt-1.5 mb-4 font-semibold text-muted">
        {notFound
          ? "It may have been deleted, or the link is wrong."
          : "Check your connection and try again."}
      </p>
      {notFound ? (
        <CandyLink href="/mine">Back to My quests</CandyLink>
      ) : (
        <CandyButton onClick={onRetry} disabled={retrying}>
          {retrying ? "Retrying…" : "Retry"}
        </CandyButton>
      )}
    </div>
  );
}

function EditForm({
  quest,
  onDeleting,
}: {
  quest: QuestDetail;
  onDeleting: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const update = useUpdateQuest();
  const remove = useDeleteQuest();
  const [stopIds, setStopIds] = useState(() => quest.stops.map((s) => s.stop.id));
  const [knownStops] = useState(() => quest.stops.map((s) => s.stop));
  const [defaultValues] = useState(() => fromQuest(quest));
  // The quest's own time may have passed today; it can stay as it is.
  const [formOptions] = useState(() => ({ keepScheduledAt: defaultValues.scheduledAt }));
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function save(values: QuestFormValues, route: string[]) {
    try {
      await update.mutateAsync({
        id: quest.id,
        input: toQuestInput(values, routeInput(route, quest.stops)),
      });
    } catch (error) {
      return isApiError(error) && error.code !== "NOT_FOUND"
        ? error.message
        : "Couldn’t save your changes. Try again.";
    }
    toast(UPDATED_MESSAGE);
    router.replace(`/quests/${quest.id}`);
  }

  async function deleteQuest() {
    onDeleting(true);
    try {
      await remove.mutateAsync(quest.id);
    } catch (error) {
      onDeleting(false);
      toast(isApiError(error) ? error.message : "Couldn’t delete the quest. Try again.");
      return;
    }
    toast(DELETED_MESSAGE);
    router.replace("/mine");
  }

  return (
    <>
      <QuestBuilder
        stopIds={stopIds}
        onAddStop={(stopId) =>
          setStopIds((ids) =>
            ids.includes(stopId) || ids.length >= QUEST_STOPS_MAX ? ids : [...ids, stopId],
          )
        }
        onRemoveStop={(stopId) => setStopIds((ids) => ids.filter((s) => s !== stopId))}
        onMoveStopUp={(index) =>
          setStopIds((ids) => {
            if (index <= 0 || index >= ids.length) return ids;
            const next = [...ids];
            [next[index - 1], next[index]] = [next[index], next[index - 1]];
            return next;
          })
        }
        knownStops={knownStops}
        defaultValues={defaultValues}
        formOptions={formOptions}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        onSubmit={save}
      />

      <CandyButton variant="ghost" size="big" onClick={() => setConfirmOpen(true)}>
        Delete quest
      </CandyButton>

      <Sheet open={confirmOpen} onClose={() => setConfirmOpen(false)} labelledBy="delete-title">
        <h3 id="delete-title" className="text-candy-2xl leading-[1.05] font-extrabold">
          Delete this quest?
        </h3>
        <p className="mt-3 mb-4 text-candy-lg leading-[1.4] font-medium">
          {quest.title} and its route will be gone for good. This can’t be undone.
        </p>
        <CandyButton size="big" category={quest.category} onClick={deleteQuest} disabled={remove.isPending}>
          {remove.isPending ? "Deleting…" : "Yes, delete it"}
        </CandyButton>
        <CandyButton variant="ghost" size="big" className="mt-2.5" onClick={() => setConfirmOpen(false)}>
          Keep it
        </CandyButton>
      </Sheet>
    </>
  );
}
