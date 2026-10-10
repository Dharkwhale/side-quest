"use client";

import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { RouteMap } from "@/components/candy/RouteMap";
import { categoryVars } from "@/components/candy/vars";
import { isApiError, type QuestDetail } from "@/lib/api/types";
import { useMe } from "@/lib/queries/me";
import { useQuest } from "@/lib/queries/quests";
import { QuestDetailSkeleton } from "./QuestDetailSkeleton";
import { QuestHero } from "./QuestHero";

const NOTICE =
  "mx-4 mt-16 rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** Slides up on open, as the prototype's overlay does; still under reduced motion. */
const SLIDE_UP = "animate-overlay-up motion-reduce:animate-none";

/** The quest page: loading, not found, error, or the quest itself. */
export function QuestDetailScreen({ id }: { id: string }) {
  const quest = useQuest(id);

  // One container for every state, so the slide plays once, not again when data lands.
  return (
    <div className={SLIDE_UP}>
      {quest.isPending ? (
        <QuestDetailSkeleton />
      ) : quest.isError ? (
        <LoadError
          notFound={isApiError(quest.error) && quest.error.code === "NOT_FOUND"}
          retrying={quest.isFetching}
          onRetry={() => quest.refetch()}
        />
      ) : (
        <QuestView quest={quest.data} />
      )}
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
      <h1 className="text-candy-h2 font-extrabold">
        {notFound ? "Quest not found" : "Couldn’t load this quest"}
      </h1>
      <p className="mt-1.5 mb-4 font-semibold text-muted">
        {notFound
          ? "It may have been deleted, or the link is wrong."
          : "Check your connection and try again."}
      </p>
      {notFound ? (
        <CandyLink href="/discover">Back to Discover</CandyLink>
      ) : (
        <CandyButton onClick={onRetry} disabled={retrying}>
          {retrying ? "Retrying…" : "Retry"}
        </CandyButton>
      )}
    </div>
  );
}

function QuestView({ quest }: { quest: QuestDetail }) {
  const { data: me } = useMe();
  const joined = quest.myStatus === "joined";

  return (
    <div style={categoryVars(quest.category)}>
      <QuestHero quest={quest} />
      <h2 className="mx-4 mt-5.5 mb-0.5 text-candy-2xl font-extrabold">The route</h2>
      <p className="mx-4 mb-2 font-semibold text-muted">Tap a stop to see what happens there.</p>
      <div className="mx-2.5">
        <RouteMap
          stops={quest.stops}
          category={quest.category}
          doneStopIds={quest.myCheckIns.map((c) => c.stopId)}
          showYou={joined}
          youEmoji={me?.user.avatarEmoji}
          xpReward={quest.level * 100}
        />
      </div>
    </div>
  );
}
