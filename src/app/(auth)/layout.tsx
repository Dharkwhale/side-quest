import type { ReactNode } from "react";

/** Auth screens: candy sky, no player header or bottom nav, 440 px column. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative z-1 mx-auto min-h-dvh max-w-110 pt-[max(12px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      {children}
    </main>
  );
}
