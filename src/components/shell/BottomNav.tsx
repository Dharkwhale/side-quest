"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasEnded } from "@/lib/history";
import { useMe } from "@/lib/queries/me";

const TABS = [
  { href: "/discover", icon: "🧭", label: "Discover" },
  { href: "/map", icon: "🗺️", label: "Quest map" },
  { href: "/create", icon: "✏️", label: "Create" },
  { href: "/mine", icon: "🎒", label: "My quests" },
] as const;

/** The fixed four-tab bar, sitting above the iPhone home indicator. */
export function BottomNav() {
  const pathname = usePathname();
  const { data } = useMe();
  // "Today" for the ended rule; the badge counts what's still under Joined.
  const [now] = useState(() => new Date());
  const joined =
    data?.joinedQuests.filter((q) => q.myStatus === "joined" && !hasEnded(q, now)).length ?? 0;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-5 px-3 pb-[calc(10px+env(safe-area-inset-bottom,0px))]"
    >
      <div className="mx-auto flex max-w-104 gap-1 rounded-candy-nav border-3 border-white bg-card p-1.5 shadow-candy-nav">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex-1 rounded-candy-tab px-0.5 pt-1.5 pb-1 text-center text-candy-xs font-extrabold ${
                active ? "bg-chip" : ""
              }`}
            >
              <span aria-hidden="true" className="block text-candy-icon-sm leading-[1.1]">
                {tab.icon}
              </span>
              {tab.label}
              {tab.href === "/mine" && joined > 0 && (
                <span className="absolute top-0 right-[14%] min-w-5 rounded-full border-2 border-white bg-badge px-1.5 pt-px text-candy-2xs text-white">
                  {joined}
                  <span className="sr-only"> joined</span>
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
