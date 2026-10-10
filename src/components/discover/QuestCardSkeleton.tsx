const BLOCK = "rounded-full bg-chip";

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="mb-4.5 rounded-candy-card border-3 border-white bg-card px-3.5 pt-3.5 pb-3 shadow-candy-card motion-safe:animate-pulse"
    >
      <div className="flex items-center gap-3">
        <div className="size-13 flex-none rounded-candy-banner bg-chip" />
        <div className="flex-1 space-y-2">
          <div className={`${BLOCK} h-5 w-3/4`} />
          <div className={`${BLOCK} h-3.5 w-1/2`} />
        </div>
      </div>
      <div className={`${BLOCK} mt-2.5 mb-1 aspect-[320/74] w-full`} />
      <div className={`${BLOCK} mb-2.5 h-3.5 w-2/3`} />
      <div className="mb-3 flex gap-1.5">
        <div className={`${BLOCK} h-6 w-20`} />
        <div className={`${BLOCK} h-6 w-14`} />
        <div className={`${BLOCK} h-6 w-24`} />
      </div>
      <div className="flex items-center justify-between">
        <div className="w-2/5 space-y-1.5">
          <div className={`${BLOCK} h-3.5`} />
          <div className={`${BLOCK} h-3.5 w-3/4`} />
        </div>
        <div className={`${BLOCK} h-11 w-32`} />
      </div>
    </div>
  );
}

/** Candy-shaped placeholders while the feed loads. */
export function QuestCardSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Loading quests
      </p>
      {Array.from({ length: count }, (_, k) => (
        <SkeletonCard key={k} />
      ))}
    </div>
  );
}
