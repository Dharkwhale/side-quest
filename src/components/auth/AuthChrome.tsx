import type { ReactNode } from "react";
import Link from "next/link";
import { APP_NAME } from "@/lib/tokens";

/** Shared brand title + subtitle for auth screens. */
export function AuthBrand({ subtitle }: { subtitle: string }) {
  return (
    <header className="mb-4">
      <h1 className="text-[length:clamp(32px,9vw,40px)] leading-none font-extrabold text-white text-shadow-candy-title">
        {APP_NAME}
      </h1>
      <p className="mt-1.5 text-candy-lg font-semibold text-ink/85">{subtitle}</p>
    </header>
  );
}

/** White/dark card wrapping a form. */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-candy-card border-3 border-white bg-card px-4 pt-4 pb-3.5 shadow-candy-card">
      {children}
    </div>
  );
}

export function OrDivider() {
  return (
    <div
      role="separator"
      aria-label="Or"
      className="my-4 flex items-center gap-3 text-candy-sm font-extrabold text-muted"
    >
      <span className="h-0.5 flex-1 rounded-full bg-white/80" aria-hidden="true" />
      OR
      <span className="h-0.5 flex-1 rounded-full bg-white/80" aria-hidden="true" />
    </div>
  );
}

export function AuthBackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-3 inline-block min-h-11 pt-2 text-candy-md font-extrabold text-purple">
      ← {children}
    </Link>
  );
}
