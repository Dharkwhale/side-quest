/** The prototype's four clouds: position and size. */
const CLOUDS = [
  { left: "4%", top: "6%", small: false },
  { left: "72%", top: "14%", small: false },
  { left: "30%", top: "52%", small: true },
  { left: "80%", top: "70%", small: false },
] as const;

/** Fixed sky decoration behind player screens. Still, as in the prototype. */
export function Clouds() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {CLOUDS.map((cloud) => (
        <span
          key={`${cloud.left}-${cloud.top}`}
          className={`absolute opacity-55 ${
            cloud.small ? "text-candy-cloud-sm" : "text-candy-cloud"
          }`}
          style={{ left: cloud.left, top: cloud.top }}
        >
          ☁️
        </span>
      ))}
    </div>
  );
}
