"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { CitySegment } from "@/components/candy/CitySegment";
import { FilterRail } from "@/components/candy/FilterRail";
import { useQuests } from "@/lib/queries/quests";
import {
  discoverSearch,
  filterDiscoverQuests,
  parseCity,
  parseWhen,
  type CitySelection,
  type WhenSelection,
} from "@/lib/filters";
import { CATEGORIES, type Category } from "@/lib/tokens";
import { FilterChips } from "./FilterChips";
import { WhenChips } from "./WhenChips";
import { QuestCard } from "./QuestCard";
import { QuestCardSkeletons } from "./QuestCardSkeleton";

/** The ?category= value if it names a category; anything else means All. */
export function parseCategory(value: string | null): Category | null {
  return value !== null && Object.hasOwn(CATEGORIES, value) ? (value as Category) : null;
}

const NOTICE =
  "mb-4.5 rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";

/** City, when, category filters and the quest list. Filters live in the URL. */
export function DiscoverFeed() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const category = parseCategory(searchParams.get("category"));
  const city = parseCity(searchParams.get("city"));
  const when = parseWhen(searchParams.get("when"));
  const quests = useQuests(category ? { category } : {});

  const writeDiscoverUrl = (next: {
    category: Category | null;
    city: CitySelection;
    when: WhenSelection;
  }) => {
    // router.replace keeps useSearchParams in sync; raw pushState does not.
    const search = discoverSearch({
      category: next.category,
      city: next.city,
      when: next.when,
    });
    router.replace(search ? `${pathname}${search}` : pathname, { scroll: false });
  };

  const filtered = quests.data
    ? filterDiscoverQuests(quests.data, city, when)
    : [];

  return (
    <>
      <CitySegment
        selected={city}
        onSelect={(next) => writeDiscoverUrl({ category, city: next, when })}
      />
      <WhenChips
        selected={when}
        onSelect={(next) => writeDiscoverUrl({ category, city, when: next })}
      />
      <FilterRail label="Type" groupLabel="Filter by category">
        <FilterChips
          selected={category}
          onSelect={(next) => writeDiscoverUrl({ category: next, city, when })}
          bare
        />
      </FilterRail>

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
      ) : filtered.length === 0 ? (
        <div className={NOTICE}>
          <div aria-hidden="true" className="text-candy-empty">
            🗺️
          </div>
          <h2 className="text-candy-h2 font-extrabold">No quests here yet</h2>
          <p className="mt-1.5 mb-4 font-semibold text-muted">
            Be the first to build one with these filters.
          </p>
          <CandyLink href="/create">Create a quest</CandyLink>
        </div>
      ) : (
        filtered.map((quest) => <QuestCard key={quest.id} quest={quest} />)
      )}
    </>
  );
}
