import type { ReactNode } from "react";

/** Full-screen pages: a flat sky over the feed, with no header or bottom nav. */
export default function FullscreenLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 bg-sky2" />
      <main className="relative z-1 mx-auto max-w-110 pt-3 pb-35">{children}</main>
    </>
  );
}
