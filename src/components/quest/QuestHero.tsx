"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CandyAnchor, CandyLink } from "@/components/candy/CandyButton";
import type { QuestDetail } from "@/lib/api/types";
import { budgetShortLabel, formatQuestDate, levelStars } from "@/lib/format";
import { useQuest } from "@/lib/queries/quests";
import { CATEGORIES, FACE_COLOURS } from "@/lib/tokens";

export interface QuestHeroProps {
  quest: QuestDetail;
}

/** Most player faces shown before the count takes over. */
const MAX_FACES = 5;

function playersText(quest: QuestDetail): string {
  const n = quest.playerCount;
  const started = quest.players.filter((p) => p.startedAt !== null).length;
  const base = quest.cap !== null ? `${n} of ${quest.cap} players` : `${n} player${n === 1 ? "" : "s"} joined`;
  if (started === 0) return base;
  return `${base} · ${started} started`;
}

/** Back button, category pill and everything above the route, as in the prototype's openQuest(). */
export function QuestHero({ quest }: QuestHeroProps) {
  const router = useRouter();
  const category = CATEGORIES[quest.category];
  const joined = quest.myStatus === "joined";
  const faces = quest.players.slice(0, MAX_FACES);
  // Only verified check-ins count as done; unverified ones wait for an admin.
  const doneCount = quest.myCheckIns.filter((c) => c.verified).length;
  const waitingCount = quest.myCheckIns.length - doneCount;

  function back() {
    // Opened straight from a shared link, there's nothing to go back to.
    if (window.history.length > 1) router.back();
    else router.push("/discover");
  }

  return (
    <>
      <div className="flex items-center justify-between px-4">
        <button
          type="button"
          aria-label="Back"
          onClick={back}
          className="grid size-11.5 place-items-center rounded-full border-3 border-white bg-card text-candy-icon-sm font-extrabold shadow-candy-edge"
        >
          ←
        </button>
        <div className="flex items-center gap-2">
          {quest.canEdit && (
            <CandyLink
              href={`/quests/${quest.id}/edit`}
              variant="ghost"
              size="small"
              aria-label="Edit quest"
            >
              <span aria-hidden="true">✏️</span> Edit
            </CandyLink>
          )}
          <div className="whitespace-nowrap rounded-full bg-white px-3 pt-1 pb-0.5 text-candy-md font-extrabold text-plum shadow-candy-coins">
            <span aria-hidden="true">{category.icon}</span> {category.label}
          </div>
        </div>
      </div>

      {/* The prototype inherits the font's normal line height, not preflight's 1.5. */}
      <div className="px-4 pt-2.5 leading-[normal]">
        <div
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-candy-hero bg-[var(--c)] text-candy-hero shadow-candy-tile"
        >
          {category.icon}
        </div>
        <h1 className="mt-2.5 mb-1 text-[length:clamp(28px,8.7vw,var(--text-candy-hero))] leading-none font-extrabold">
          {quest.title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-candy-sm font-bold text-muted">
          <span>
            by <b className="text-ink">{quest.isCreator ? "You" : quest.creator.name}</b>{" "}
            {`@${quest.creator.handle}`}
          </span>
          {quest.visibility === "invite_only" && (
            <span className="rounded-full bg-chip px-2.5 pt-0.75 pb-px text-ink">
              <span aria-hidden="true">🔒</span> Invite only
            </span>
          )}
        </div>
        {quest.basedOnQuestId && <BasedOn id={quest.basedOnQuestId} copy={quest} />}
        <p className="mt-2 mb-3.5 max-w-[60ch] text-candy-lg leading-[1.4] font-medium">
          {quest.description}
        </p>

        <dl className="mb-3 grid grid-cols-2 gap-2.5">
          <Stat label="Level">
            <span aria-hidden="true" className="tracking-[1px] text-gold text-shadow-candy-stars">
              {levelStars(quest.level)}
            </span>{" "}
            {quest.level}
          </Stat>
          <Stat label="Stops">{quest.stops.length} places</Stat>
          <Stat label="Time">{quest.durationText}</Stat>
          <Stat label="Budget">{budgetShortLabel(quest.budget)}</Stat>
        </dl>

        <div className="flex items-center gap-2.5 rounded-candy-stat bg-[var(--c)] px-3.5 pt-2.5 pb-2 text-candy-lg font-extrabold text-white shadow-candy-when">
          <span aria-hidden="true">📅</span>
          {quest.scheduledAt ? formatQuestDate(quest.scheduledAt) : "Self-paced, play it any day"}
        </div>

        <div className="mt-3.5 mb-1 flex items-center gap-2 text-candy-md font-semibold text-muted">
          {faces.length > 0 && (
            <ul aria-label="Players" className="flex">
              {faces.map((player, i) => (
                <li
                  key={i}
                  className="-ml-2.5 grid size-7.5 place-items-center rounded-full border-2 border-white text-candy-xs first:ml-0"
                  style={{ background: FACE_COLOURS[i] }}
                >
                  <span aria-hidden="true">{player.avatarEmoji}</span>
                  <span className="sr-only">{player.firstName}</span>
                </li>
              ))}
            </ul>
          )}
          <span>{playersText(quest)}</span>
        </div>

        {joined && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-candy-md font-extrabold">
              {doneCount}/{quest.stops.length} stops checked in
              {waitingCount > 0 && ` · ⏳ ${waitingCount} waiting for admin`}
            </p>
            {quest.whatsappUrl && (
              <CandyAnchor href={quest.whatsappUrl} variant="ghost" size="small">
                💬 WhatsApp group
              </CandyAnchor>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * "Based on The Lagos food run by @chidera", for a copy of someone else's
 * quest. The API only sends the origin's id while it's public, so it's
 * fetched by id; until it loads, or if it's gone, nothing shows.
 */
function BasedOn({ id, copy }: { id: string; copy: QuestDetail }) {
  const { data: original } = useQuest(id);
  if (!original || original.creator.handle === copy.creator.handle) return null;
  return (
    <p className="mt-1 text-candy-sm font-bold text-muted">
      Based on <b className="text-ink">{original.title}</b> by @{original.creator.handle}
    </p>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-candy-stat border-3 border-white bg-card px-3 pt-2 pb-1.5 shadow-candy-edge">
      <dt className="text-candy-xs font-bold text-muted">{label}</dt>
      <dd className="text-candy-stat font-extrabold">{children}</dd>
    </div>
  );
}
