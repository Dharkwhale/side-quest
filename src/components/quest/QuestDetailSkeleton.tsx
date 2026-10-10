const BLOCK = "rounded-full bg-chip";

/** The quest page's shape while it loads. */
export function QuestDetailSkeleton() {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Loading quest
      </p>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="flex items-center justify-between px-4">
          <div className="size-11.5 rounded-full border-3 border-white bg-card shadow-candy-edge" />
          <div className={`${BLOCK} h-7 w-28 bg-card`} />
        </div>
        <div className="px-4 pt-2.5">
          <div className="size-16 rounded-candy-hero bg-card" />
          <div className={`${BLOCK} mt-2.5 mb-2 h-8 w-3/4 bg-card`} />
          <div className={`${BLOCK} h-4 w-1/2 bg-card`} />
          <div className="mt-3 mb-3.5 space-y-2">
            <div className={`${BLOCK} h-4 bg-card`} />
            <div className={`${BLOCK} h-4 w-5/6 bg-card`} />
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }, (_, k) => (
              <div
                key={k}
                className="h-15 rounded-candy-stat border-3 border-white bg-card shadow-candy-edge"
              />
            ))}
          </div>
          <div className="h-11 rounded-candy-stat bg-card" />
        </div>
        <div className={`${BLOCK} mx-4 mt-5.5 mb-3 h-6 w-32 bg-card`} />
        <div className="mx-2.5 aspect-[360/700] rounded-candy-world border-4 border-white bg-card shadow-candy-world" />
      </div>
    </div>
  );
}
