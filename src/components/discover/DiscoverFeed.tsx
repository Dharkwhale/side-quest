"use client";

import { useSearchParams } from "next/navigation";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { useQuests } from "@/lib/queries/quests";
import { CATEGORIES, type Category } from "@/lib/tokens";
import { FilterChips } from "./FilterChips";
import { QuestCard } from "./QuestCard";
import { QuestCardSkeletons } from "./QuestCardSkeleton";

/** The ?category= value if it names a category; anything else means All. */
export function parseCategory(value: string | null): Category | null {
  return value !== null && Object.hasOwn(CATEGORIES, value) ? (value as Category) : null;
}

const NOTICE =
  "mb-4.5 rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** Category chips and the quest list. The filter lives in the URL. */
export function DiscoverFeed() {
  const searchParams = useSearchParams();
  const category = parseCategory(searchParams.get("category"));
  const quests = useQuests(category ? { category } : {});

  function select(next: Category | null) {
    // Native history syncs useSearchParams without a server round trip,
    // and each filter gets its own Back entry.
    const url = next ? `?category=${next}` : window.location.pathname;
    window.history.pushState(null, "", url);
  }

  return (
    <>
      <FilterChips selected={category} onSelect={select} />
      {quests.isPending ? (
        <QuestCardSkeletons />
      ) : quests.isError ? (
        <div role="alert" className={NOTICE}>
          <div aria-hidden="true" className="text-candy-empty">
            😵
          </div>
          <h2 className="text-candy-h2 font-extrabold">Couldn’t load quests</h2>
          <p className="mt-1.5 mb-4 font-semibold text-muted">
            Check your connection and try again.
          </p>
          <CandyButton onClick={() => quests.refetch()} disabled={quests.isFetching}>
            {quests.isFetching ? "Retrying…" : "Retry"}
          </CandyButton>
        </div>
      ) : quests.data.length === 0 ? (
        <div className={NOTICE}>
          <div aria-hidden="true" className="text-candy-empty">
            🗺️
          </div>
          <h2 className="text-candy-h2 font-extrabold">No quests here yet</h2>
          <p className="mt-1.5 mb-4 font-semibold text-muted">
            Be the first to build one in this category.
          </p>
          <CandyLink href="/create">Create a quest</CandyLink>
        </div>
      ) : (
        quests.data.map((quest) => <QuestCard key={quest.id} quest={quest} />)
      )}
    </>
  );
}
