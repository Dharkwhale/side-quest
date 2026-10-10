import type { CSSProperties } from "react";

/** The prototype's four clouds: position, size and a drift offset each. */
const CLOUDS = [
  { left: "4%", top: "6%", small: false, delay: "0s" },
  { left: "72%", top: "14%", small: false, delay: "-12s" },
  { left: "30%", top: "52%", small: true, delay: "-25s" },
  { left: "80%", top: "70%", small: false, delay: "-33s" },
] as const;

/** Fixed sky decoration behind player screens. Drifts only when motion is allowed. */
export function Clouds() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {CLOUDS.map((cloud) => (
        <span
          key={`${cloud.left}-${cloud.top}`}
          className={`absolute opacity-55 motion-safe:animate-drift ${
            cloud.small ? "text-candy-cloud-sm" : "text-candy-cloud"
          }`}
          style={{ left: cloud.left, top: cloud.top, animationDelay: cloud.delay } as CSSProperties}
        >
          ☁️
        </span>
      ))}
    </div>
  );
}
