import type { ReactNode } from "react";
import { CandyLink } from "@/components/candy/CandyButton";
import { MiniMap } from "@/components/candy/MiniMap";
import { categoryVars } from "@/components/candy/vars";
import type { QuestListItem } from "@/lib/api/types";
import { budgetShortLabel, formatQuestDate, formatQuestDay, levelStars } from "@/lib/format";
import { CATEGORIES } from "@/lib/tokens";

export interface QuestCardProps {
  quest: QuestListItem;
  /** My quests: check-in progress, or Completed once every stop is done. */
  showProgress?: boolean;
  /** My quests' Past section: Completed or Not completed, and a slot for Run it back. */
  past?: boolean;
  /** Shown before View quest on a past card. */
  action?: ReactNode;
}

const PILL = "rounded-full px-2.5 pt-0.75 pb-px text-candy-sm font-bold";

/** Each area once, in route order: "Yaba → Surulere → Ikoyi". */
function areaRoute(quest: QuestListItem): string {
  return [...new Set(quest.stops.map((s) => s.stop.areaName))].join(" → ");
}

function dateLine(quest: QuestListItem): string {
  if (quest.scheduledAt) return formatQuestDate(quest.scheduledAt);
  return quest.myCompletedAt
    ? `Self-paced, finished ${formatQuestDay(quest.myCompletedAt)}`
    : "Self-paced, any day";
}

/** A Discover feed card, as in the prototype's card(). */
export function QuestCard({ quest, showProgress = false, past = false, action }: QuestCardProps) {
  const category = CATEGORIES[quest.category];
  const full = quest.cap !== null && quest.playerCount >= quest.cap;
  const players =
    quest.cap !== null ? `${quest.playerCount}/${quest.cap} players` : `${quest.playerCount} played`;
  // Only verified check-ins count, as on the quest page.
  const checkedIn = quest.myCheckIns.filter((c) => c.verified).length;

  return (
    <article
      className="mb-4.5 rounded-candy-card border-3 border-white bg-card px-3.5 pt-3.5 pb-3 shadow-candy-card"
      style={categoryVars(quest.category)}
    >
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="grid size-13 flex-none place-items-center rounded-candy-banner bg-[var(--c)] text-candy-deco shadow-candy-tile"
        >
          {category.icon}
        </div>
        <div>
          <h2 className="m-0 text-candy-h2 leading-[1.05] font-extrabold">{quest.title}</h2>
          <div className="mt-0.5 text-candy-sm font-bold text-muted">
            <span
              aria-hidden="true"
              className="tracking-[1px] text-gold text-shadow-candy-stars"
            >
              {levelStars(quest.level)}
            </span>{" "}
            Level {quest.level}, {category.label}
          </div>
        </div>
      </div>

      <MiniMap
        category={quest.category}
        icons={quest.stops.map((s) => s.stop.icon)}
        className="mt-2.5 mb-1"
      />
      <p className="mb-2.5 text-candy-sm leading-[1.3] font-semibold text-muted">{areaRoute(quest)}</p>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className={`${PILL} bg-chip`}>{budgetShortLabel(quest.budget)}</span>
        <span className={`${PILL} bg-chip`}>{quest.durationText}</span>
        <span className={`${PILL} ${full ? "bg-chip" : "bg-[var(--c)] text-white"}`}>{players}</span>
        {quest.visibility === "invite_only" && (
          <span className={`${PILL} bg-chip`}>
            <span aria-hidden="true">🔒</span> Invite only
          </span>
        )}
        {quest.isCreator ? (
          <span className={`${PILL} bg-gold text-plum`}>★ Your quest</span>
        ) : (
          quest.myStatus === "joined" && <span className={`${PILL} bg-chip`}>✓ Joined</span>
        )}
        {past ? (
          quest.myCompletedAt ? (
            <span className={`${PILL} bg-status-ok text-status-ok-ink`}>✓ Completed</span>
          ) : (
            <span className={`${PILL} bg-chip`}>Not completed</span>
          )
        ) : (
          showProgress &&
          (quest.myCompletedAt ? (
            <span className={`${PILL} bg-status-ok text-status-ok-ink`}>✓ Completed</span>
          ) : (
            quest.myStatus === "joined" && (
              <span className={`${PILL} bg-chip`}>
                {checkedIn}/{quest.stops.length} stops
              </span>
            )
          ))
        )}
      </div>

      <div className="flex items-center justify-between gap-2.5">
        <div className="text-candy-sm leading-[1.2] font-semibold text-muted">
          {dateLine(quest)}
          <br />
          by <b className="text-ink">{quest.isCreator ? "You" : quest.creator.name}</b>
        </div>
        {!past && (
          <CandyLink href={`/quests/${quest.id}`} aria-label={`View quest: ${quest.title}`}>
            View quest
          </CandyLink>
        )}
      </div>
      {past && (
        <div className="mt-2.5 flex flex-wrap justify-end gap-2">
          {action}
          <CandyLink
            href={`/quests/${quest.id}`}
            variant="ghost"
            aria-label={`View quest: ${quest.title}`}
          >
            View quest
          </CandyLink>
        </div>
      )}
    </article>
  );
}
