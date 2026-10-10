import { CARD } from "./styles";

/** The three builder cards as placeholders, while the draft or quest loads. */
export function BuilderSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      {["h-28", "h-72", "h-96"].map((height) => (
        <div
          key={height}
          aria-hidden="true"
          className={`${CARD} ${height} motion-safe:animate-pulse`}
        />
      ))}
    </div>
  );
}
