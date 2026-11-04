"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { RouteMap } from "@/components/candy/RouteMap";
import { confetti } from "@/components/candy/confetti";
import { useToast } from "@/components/candy/Toast";
import { categoryVars } from "@/components/candy/vars";
import { isApiError, type QuestDetail } from "@/lib/api/types";
import { requireAuth } from "@/lib/auth/requireAuth";
import { useCheckIn } from "@/lib/geo/useCheckIn";
import { useMe } from "@/lib/queries/me";
import { queryKeys } from "@/lib/queries/keys";
import { useQuest, useStartQuest } from "@/lib/queries/quests";
import { QuestDetailSkeleton } from "./QuestDetailSkeleton";
import { QuestFooter } from "./QuestFooter";
import { QuestHero } from "./QuestHero";
import { StartSheet } from "./StartSheet";
import { StopSheet } from "./StopSheet";
import { TrophySheet } from "./TrophySheet";

const NOTICE =
  "mx-4 mt-16 rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** Slides up on open, as the prototype's overlay does; still under reduced motion. */
const SLIDE_UP = "animate-overlay-up motion-reduce:animate-none";

/** The quest page: loading, not found, error, or the quest itself. */
export function QuestDetailScreen({ id }: { id: string }) {
  const quest = useQuest(id);

  // One container for every state, so the slide plays once, not again when data lands.
  // The footer sits outside it: a transformed parent would unpin a fixed child.
  return (
    <>
      <div className={SLIDE_UP}>
        {quest.data ? (
          <QuestView quest={quest.data} />
        ) : quest.isPending ? (
          <QuestDetailSkeleton />
        ) : (
          <LoadError
            notFound={isApiError(quest.error) && quest.error.code === "NOT_FOUND"}
            retrying={quest.isFetching}
            onRetry={() => quest.refetch()}
          />
        )}
      </div>
      {quest.data && <QuestFooter quest={quest.data} />}
    </>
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
  const toast = useToast();
  const router = useRouter();
  const startQuest = useStartQuest();
  const client = useQueryClient();
  const joined = quest.myStatus === "joined";
  const [stopIndex, setStopIndex] = useState<number | null>(null);
  const [trophyOpen, setTrophyOpen] = useState(false);
  const [startOpen, setStartOpen] = useState(false);

  // Friends tapping Start show up here without a full reload.
  useEffect(() => {
    if (!joined) return;
    const tick = window.setInterval(() => {
      void client.invalidateQueries({ queryKey: queryKeys.quests.detail(quest.id) });
    }, 15_000);
    return () => window.clearInterval(tick);
  }, [joined, quest.id, client]);

  const checkIn = useCheckIn(quest.id, {
    onResult: (result) => {
      setStopIndex(null);
      checkIn.reset();
      if (!result.verified) {
        toast("Saved. An admin will confirm it.");
        return;
      }
      toast(`+${result.xpAwarded} XP`);
      if (result.questCompleted) {
        confetti();
        setTrophyOpen(true);
      }
    },
  });

  function closeStop() {
    setStopIndex(null);
    checkIn.reset();
  }

  function openTrophy() {
    setTrophyOpen(true);
    if (quest.myCompletedAt !== null) confetti();
  }

  function onBegin() {
    if (!requireAuth(router)) return;
    startQuest.mutate(quest.id, {
      onSuccess: () => {
        toast(
          quest.stops[0]
            ? `You’re off. Stop 1 is ${quest.stops[0].stop.name}`
            : "You’re off. Have fun out there.",
        );
        setStartOpen(false);
      },
      onError: (error) =>
        toast(isApiError(error) ? error.message : "Couldn’t start. Try again."),
    });
  }

  const startedPlayers = quest.players.filter((p) => p.startedAt !== null);
  const othersStarted = startedPlayers.filter((p) => {
    if (!me) return true;
    const myFirst = me.user.name.trim().split(/\s+/)[0] ?? "";
    return !(p.avatarEmoji === me.user.avatarEmoji && p.firstName === myFirst);
  });

  return (
    <div style={categoryVars(quest.category)}>
      <QuestHero quest={quest} />
      <h2 className="mx-4 mt-5.5 mb-0.5 text-candy-2xl font-extrabold">The route</h2>
      <p className="mx-4 mb-2 font-semibold text-muted">Tap a stop to see what happens there.</p>
      <div className="mx-2.5">
        <RouteMap
          stops={quest.stops}
          category={quest.category}
          doneStopIds={quest.myCheckIns.filter((c) => c.verified).map((c) => c.stopId)}
          pendingStopIds={quest.myCheckIns.filter((c) => !c.verified).map((c) => c.stopId)}
          showYou={joined}
          youEmoji={me?.user.avatarEmoji}
          startedPlayers={othersStarted}
          xpReward={quest.level * 100}
          onStartClick={() => setStartOpen(true)}
          onStopClick={(_, index) => setStopIndex(index)}
          onTrophyClick={openTrophy}
        />
      </div>

      <StopSheet
        quest={quest}
        index={stopIndex}
        onClose={closeStop}
        checkIn={checkIn.state}
        onCheckIn={checkIn.start}
        onRetry={checkIn.retry}
        onAnyway={checkIn.anyway}
      />
      <StartSheet
        quest={quest}
        open={startOpen}
        busy={startQuest.isPending}
        onClose={() => setStartOpen(false)}
        onStart={onBegin}
      />
      <TrophySheet quest={quest} open={trophyOpen} onClose={() => setTrophyOpen(false)} />
    </div>
  );
}
