import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverFeed } from "@/components/discover/DiscoverFeed";
import { FilterChips } from "@/components/discover/FilterChips";
import { QuestCardSkeletons } from "@/components/discover/QuestCardSkeleton";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <>
      <h1 className="mt-4.5 text-[length:clamp(32px,10.5vw,var(--text-candy-title))] leading-none font-extrabold tracking-[-0.5px] text-white text-shadow-candy-title">
        Discover quests
      </h1>
      <p className="mt-1.5 mb-3.5 text-candy-lg font-semibold opacity-85">
        Real adventures across Lagos and Ibadan. Pick your next one.
      </p>
      {/* The feed reads filters in the browser; until then, the same shapes. */}
      <Suspense
        fallback={
          <>
            <div inert className="mb-3 h-13 rounded-full border-3 border-white bg-card shadow-candy-edge" />
            <div inert>
              <FilterChips selected={undefined} />
            </div>
            <QuestCardSkeletons />
          </>
        }
      >
        <DiscoverFeed />
      </Suspense>
    </>
  );
}
