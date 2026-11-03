"use client";

import type { ReactNode } from "react";
import { CandyAnchor, CandyButton } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import { categoryVars } from "@/components/candy/vars";
import type { QuestDetail, QuestStopView } from "@/lib/api/types";
import { formatQuestDay } from "@/lib/format";
import type { CheckInState } from "@/lib/geo/useCheckIn";

export interface StopSheetProps {
  quest: QuestDetail;
  /** 0-based index into quest.stops; null hides the sheet. */
  index: number | null;
  onClose: () => void;
  /** The check-in in progress, if any; only its own stop's state shows here. */
  checkIn: CheckInState;
  onCheckIn: (stopId: string) => void;
  onRetry: () => void;
  onAnyway: () => void;
}

const TITLE_ID = "stop-sheet-title";
const NOTE = "rounded-candy-label bg-chip px-3 pt-2.5 pb-2 text-center font-bold";

/** Google Maps walking/driving directions to a stop, in a new tab. */
export function directionsUrl({ lat, lng }: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** A stop's details and its check-in, as in the prototype's openStop(). */
export function StopSheet({ quest, index, onClose, ...rest }: StopSheetProps) {
  const entry = index === null ? undefined : quest.stops[index];
  return (
    <Sheet open={entry !== undefined} onClose={onClose} labelledBy={TITLE_ID}>
      {entry && index !== null && (
        <StopSheetBody quest={quest} entry={entry} index={index} onClose={onClose} {...rest} />
      )}
    </Sheet>
  );
}

function StopSheetBody({
  quest,
  entry,
  index,
  onClose,
  checkIn,
  onCheckIn,
  onRetry,
  onAnyway,
}: Omit<StopSheetProps, "index"> & { entry: QuestStopView; index: number }) {
  const { stop } = entry;
  const mine = checkIn.status !== "idle" && checkIn.stopId === stop.id ? checkIn : null;
  const back = (
    <CandyButton variant="ghost" className="w-full" onClick={onClose}>
      Back to the map
    </CandyButton>
  );

  return (
    <div style={categoryVars(quest.category)}>
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="grid size-13 flex-none place-items-center rounded-candy-banner bg-[var(--c)] text-candy-deco shadow-candy-tile"
        >
          {stop.icon}
        </div>
        <div>
          <h3 id={TITLE_ID} className="text-candy-2xl leading-[1.05] font-extrabold">
            {stop.name}
          </h3>
          <div className="font-bold text-muted">
            Stop {index + 1} of {quest.stops.length}, {stop.areaName}, {entry.estTimeText}
          </div>
        </div>
      </div>

      {mine?.status === "locating" || mine?.status === "saving" ? (
        <p role="status" className="my-6 text-center text-candy-lg font-extrabold">
          <span aria-hidden="true" className="mb-1 block text-candy-empty motion-safe:animate-pulse">
            📍
          </span>
          {mine.status === "locating" ? "Finding you…" : "Saving your check-in…"}
        </p>
      ) : mine?.status === "denied" ? (
        <Problem
          title="Location is turned off"
          body="To check in, allow location for this site: tap the icon beside the address bar (or open your browser’s site settings), allow Location, then try again. Or check in anyway and an admin will confirm it."
        >
          <CandyButton size="big" onClick={onAnyway}>
            Check in anyway
          </CandyButton>
          <CandyButton variant="ghost" className="w-full" onClick={onRetry}>
            Try again
          </CandyButton>
          {back}
        </Problem>
      ) : mine?.status === "failed" ? (
        <Problem
          title="We couldn’t find you"
          body={
            mine.reason === "timeout"
              ? "Your phone took too long to get a GPS fix. Step outside or near a window and retry."
              : "Your phone couldn’t get your location right now. Retry in a moment."
          }
        >
          <CandyButton size="big" onClick={onRetry}>
            Retry
          </CandyButton>
          <CandyButton variant="ghost" className="w-full" onClick={onAnyway}>
            Check in anyway
          </CandyButton>
          {back}
        </Problem>
      ) : mine?.status === "error" ? (
        <Problem title="Couldn’t check in" body={mine.message}>
          <CandyButton size="big" onClick={onRetry}>
            Retry
          </CandyButton>
          <CandyButton variant="ghost" className="w-full" onClick={onAnyway}>
            Check in anyway
          </CandyButton>
          {back}
        </Problem>
      ) : (
        <StopDetails quest={quest} entry={entry} onCheckIn={onCheckIn} back={back} />
      )}
    </div>
  );
}

function StopDetails({
  quest,
  entry,
  onCheckIn,
  back,
}: {
  quest: QuestDetail;
  entry: QuestStopView;
  onCheckIn: (stopId: string) => void;
  back: ReactNode;
}) {
  const { stop } = entry;
  const joined = quest.myStatus === "joined";
  const done = quest.myCheckIns.find((c) => c.stopId === stop.id);

  let action: ReactNode = null;
  if (done) {
    action = (
      <p className={NOTE}>
        {done.verified ? "✓ Checked in" : "⏳ Waiting for admin to confirm your check-in"}
      </p>
    );
  } else if (!quest.isLive && quest.scheduledAt) {
    action = <p className={NOTE}>Check-in opens on {formatQuestDay(quest.scheduledAt)}</p>;
  } else if (joined) {
    action = (
      <CandyButton size="big" onClick={() => onCheckIn(stop.id)}>
        Check in here
      </CandyButton>
    );
  } else {
    action = <p className={NOTE}>Join the quest to check in here.</p>;
  }

  return (
    <>
      <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">{entry.tip}</p>
      {stop.isPartner && stop.partnerPerk && (
        <div className="mb-3.5 rounded-candy-label bg-perk px-3 pt-2.5 pb-2 font-bold text-perk-ink">
          <span aria-hidden="true">💎</span> Partner perk: {stop.partnerPerk}
        </div>
      )}
      <div className="grid gap-3">
        {action}
        <div className="grid grid-cols-2 gap-2.5">
          <CandyAnchor
            href={directionsUrl(stop)}
            variant="ghost"
            className="w-full"
            aria-label={`Directions to ${stop.name} (opens Google Maps)`}
          >
            Directions
          </CandyAnchor>
          {back}
        </div>
      </div>
    </>
  );
}

function Problem({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <div role="alert" className="mt-3">
      <p className="text-candy-lg font-extrabold">{title}</p>
      <p className="mt-1 mb-3.5 text-candy-lg leading-[1.4] font-medium">{body}</p>
      <div className="grid gap-3">{children}</div>
    </div>
  );
}
