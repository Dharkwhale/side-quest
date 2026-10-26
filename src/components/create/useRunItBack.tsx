"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CandyButton } from "@/components/candy/CandyButton";
import { Sheet } from "@/components/candy/Sheet";
import type { QuestListItem } from "@/lib/api/types";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { runItBackDraft } from "./runItBack";

export interface RunItBack {
  /** Copies the quest into the Create draft and opens Create, asking first over a draft in progress. */
  runItBack: (quest: QuestListItem) => void;
  /** The "Replace your current draft?" sheet; render it once. */
  confirm: ReactNode;
}

/** Run it back, shared by Past cards and a past quest's footer. */
export function useRunItBack(): RunItBack {
  const router = useRouter();
  const titleId = useId();
  const [pending, setPending] = useState<QuestListItem | null>(null);

  function apply(quest: QuestListItem) {
    useCreateDraft.getState().fill(runItBackDraft(quest));
    router.push("/create");
  }

  function runItBack(quest: QuestListItem) {
    const draft = useCreateDraft.getState();
    if (draft.stopIds.length > 0 || draft.title.trim() !== "") setPending(quest);
    else apply(quest);
  }

  const confirm = (
    <Sheet open={pending !== null} onClose={() => setPending(null)} labelledBy={titleId}>
      <h3 id={titleId} className="text-candy-2xl leading-[1.05] font-extrabold">
        Replace your current draft?
      </h3>
      <p className="mt-3 mb-4 text-candy-lg leading-[1.4] font-medium">
        The quest you’re building on Create will be swapped for {pending?.title}.
      </p>
      <CandyButton
        size="big"
        category={pending?.category}
        onClick={() => {
          if (pending) apply(pending);
          setPending(null);
        }}
      >
        Replace
      </CandyButton>
      <CandyButton variant="ghost" size="big" className="mt-2.5" onClick={() => setPending(null)}>
        Keep my draft
      </CandyButton>
    </Sheet>
  );

  return { runItBack, confirm };
}
