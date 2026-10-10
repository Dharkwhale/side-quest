"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CandyButton } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import { useToast } from "@/components/candy/Toast";
import { categoryVars } from "@/components/candy/vars";
import { QUEST_STOPS_MAX } from "@/lib/api/schemas";
import type { StopView } from "@/lib/api/types";
import { useStop } from "@/lib/queries/stops";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { APP_NAME } from "@/lib/tokens";

export interface PlaceSheetProps {
  /** The tapped stop; undefined hides the sheet. */
  stop: StopView | undefined;
  /** The viewer's handle, so their own discoveries read "discovered by you". */
  viewerHandle?: string;
  onClose: () => void;
}

const TITLE_ID = "place-sheet-title";

/** Who gets credit for a stop: the team, or the player who suggested it. */
export function stopCredit(
  stop: Pick<StopView, "discoveredByHandle">,
  viewerHandle?: string,
): string {
  const handle = stop.discoveredByHandle;
  if (!handle) return `added by ${APP_NAME}`;
  return handle === viewerHandle ? "discovered by you" : `discovered by @${handle}`;
}

/** A quest-map stop, as in the prototype's openPlace(). */
export function PlaceSheet({ stop, viewerHandle, onClose }: PlaceSheetProps) {
  return (
    <Sheet open={stop !== undefined} onClose={onClose} labelledBy={TITLE_ID}>
      {stop && <PlaceSheetBody stop={stop} viewerHandle={viewerHandle} onClose={onClose} />}
    </Sheet>
  );
}

function PlaceSheetBody({
  stop,
  viewerHandle,
  onClose,
}: {
  stop: StopView;
  viewerHandle?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const inDraft = useCreateDraft((s) => s.stopIds.includes(stop.id));
  const addStop = useCreateDraft((s) => s.addStop);

  function addToRoute() {
    if (!inDraft) {
      const result = addStop(stop.id);
      toast(
        result === "full"
          ? `Your route already has ${QUEST_STOPS_MAX} stops`
          : `${stop.name} added to your route`,
      );
    }
    onClose();
    router.push("/create");
  }

  return (
    <div style={categoryVars(stop.category)}>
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
            {stop.areaName}, {stopCredit(stop, viewerHandle)}
          </div>
        </div>
      </div>

      <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">
        {stop.tip || "No tip yet."}
      </p>
      {stop.isPartner && stop.partnerPerk && (
        <div className="mb-3.5 rounded-candy-label bg-perk px-3 pt-2.5 pb-2 font-bold text-perk-ink">
          <span aria-hidden="true">💎</span> Partner perk: {stop.partnerPerk}
        </div>
      )}

      <StopQuests id={stop.id} />

      <CandyButton size="big" onClick={addToRoute}>
        {inDraft ? "Already in your route, open Create" : "Use in a new quest"}
      </CandyButton>
    </div>
  );
}

/** The quests that use this stop, as links. */
function StopQuests({ id }: { id: string }) {
  const detail = useStop(id);
  const row = "mb-3.5 flex flex-wrap items-center gap-1.5 font-bold";

  if (detail.isPending) {
    return (
      <p role="status" className={`${row} text-muted`}>
        Finding quests…
      </p>
    );
  }
  if (detail.isError) {
    return (
      <div role="alert" className={row}>
        Couldn’t load its quests.
        <CandyButton
          variant="ghost"
          size="small"
          onClick={() => detail.refetch()}
          disabled={detail.isFetching}
        >
          {detail.isFetching ? "Retrying…" : "Retry"}
        </CandyButton>
      </div>
    );
  }
  const { quests } = detail.data;
  if (quests.length === 0) {
    return <p className={row}>Not in any quest yet. Be the first to use it.</p>;
  }
  return (
    <div className={row}>
      In {quests.length} quest{quests.length > 1 ? "s" : ""}:
      {quests.map((q) => (
        <Link
          key={q.id}
          href={`/quests/${q.id}`}
          className="tap-target rounded-full bg-chip px-3 pt-1 pb-0.5 text-candy-sm font-bold text-ink no-underline"
        >
          {q.title}
        </Link>
      ))}
    </div>
  );
}
