"use client";

import { CandyButton } from "@/components/candy/CandyButton";
import { confetti } from "@/components/candy/confetti";
import { useToast } from "@/components/candy/Toast";
import { categoryVars } from "@/components/candy/vars";
import { isApiError, type QuestDetail } from "@/lib/api/types";
import { formatQuestDay } from "@/lib/format";
import { useJoinQuest, useLeaveQuest } from "@/lib/queries/quests";
import { shareLink } from "@/lib/share";

export type FooterKind = "invite" | "leave" | "leave-waitlist" | "join-waitlist" | "start" | "join";

export interface FooterAction {
  kind: FooterKind;
  label: string;
  /** Pale ghost style, for stepping back out. */
  ghost: boolean;
  note: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Which button the footer shows, and the note under it (PRD "Quest detail"). */
export function footerAction(quest: QuestDetail): FooterAction {
  const stops = quest.stops.length;

  if (quest.isCreator) {
    const players = `${plural(quest.playerCount, "player")} so far.`;
    // Invite only: the link is the only way in, so say so on the button.
    return quest.visibility === "invite_only"
      ? {
          kind: "invite",
          label: "Share invite link",
          ghost: false,
          note: `Only people with the link can find it. ${players}`,
        }
      : { kind: "invite", label: "Invite friends", ghost: false, note: `You built this quest. ${players}` };
  }

  if (quest.myStatus === "joined") {
    const pending = quest.myCheckIns.filter((c) => !c.verified).length;
    const allIn = quest.myCheckIns.length >= stops;
    const note = quest.myCompletedAt
      ? "Quest complete. Nice one!"
      : allIn && pending > 0
        ? `Waiting for an admin to confirm ${plural(pending, "check-in")}.`
        : quest.scheduledAt
          ? "You’re in. The meetup spot is shared the day before."
          : "You’re in. Check in at each stop as you go.";
    return { kind: "leave", label: "Leave quest", ghost: true, note };
  }

  if (quest.myStatus === "waitlist") {
    return {
      kind: "leave-waitlist",
      label: "Leave waitlist",
      ghost: true,
      // No auto-promotion in the MVP (PRD), so don't promise a spot.
      note: "You’re on the waitlist. Places don’t open up automatically yet.",
    };
  }

  if (quest.cap !== null && quest.playerCount >= quest.cap) {
    return {
      kind: "join-waitlist",
      label: "Join waitlist",
      ghost: false,
      note: "Quest is full. Join the waitlist to show you’re keen.",
    };
  }

  const note = `Finish all ${stops} stops to earn ${quest.level * 100} XP`;
  return quest.scheduledAt === null
    ? { kind: "start", label: "Start quest", ghost: false, note }
    : { kind: "join", label: "Join quest", ghost: false, note };
}

function errorMessage(error: unknown): string {
  return isApiError(error) ? error.message : "Something went wrong. Try again.";
}

/** The sticky call to action above the home indicator. */
export function QuestFooter({ quest }: { quest: QuestDetail }) {
  const toast = useToast();
  const join = useJoinQuest();
  const leave = useLeaveQuest();
  const action = footerAction(quest);
  const busy = join.isPending || leave.isPending;
  const onError = (error: unknown) => toast(errorMessage(error));

  function onClick() {
    // Ignore a double tap while the last change is saving; no greyed-out flash.
    if (busy) return;
    switch (action.kind) {
      case "invite":
        void shareLink(
          { title: quest.title, url: `${window.location.origin}/quests/${quest.id}` },
          toast,
        );
        return;
      case "leave":
      case "leave-waitlist":
        // Optimistic: the hook flips the page now and rolls back on error.
        leave.mutate(quest.id, { onError });
        toast(action.kind === "leave" ? `You left ${quest.title}` : "You left the waitlist");
        return;
      case "join-waitlist":
        join.mutate({ id: quest.id, waitlist: true }, { onError });
        toast("You’re on the waitlist");
        return;
      case "start":
      case "join":
        join.mutate({ id: quest.id }, { onError });
        confetti();
        toast(
          quest.scheduledAt
            ? `Joined! See you ${formatQuestDay(quest.scheduledAt)}`
            : `Quest started. Stop 1 is ${quest.stops[0]?.stop.name}`,
        );
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-11 animate-overlay-up bg-linear-to-b from-transparent to-sky2 to-35% px-4 pt-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))] motion-reduce:animate-none">
      <div className="mx-auto max-w-102" style={categoryVars(quest.category)}>
        <CandyButton
          size="big"
          variant={action.ghost ? "ghost" : "primary"}
          onClick={onClick}
          aria-disabled={busy || undefined}
        >
          {action.label}
        </CandyButton>
        <p className="mt-2 text-center text-candy-sm font-bold text-muted">{action.note}</p>
      </div>
    </div>
  );
}
