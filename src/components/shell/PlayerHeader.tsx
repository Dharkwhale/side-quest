"use client";

import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { levelProgress } from "@/lib/levels";
import { useMe } from "@/lib/queries/me";
import { AuthHeaderActions } from "./AuthHeaderActions";

/**
 * Avatar, level, XP bar and QP balance, on every player screen. While /me
 * loads or if it fails, the frame keeps its shape so the page never jumps.
 * Admins also get an Admin link, on its own line because the header row is
 * full at 390 px. The role comes from /me, so it follows the same rule as
 * the API (resolveRole).
 */
export function PlayerHeader() {
  const { data } = useMe();
  const user = data?.user;
  const progress = user ? levelProgress(user.xpTotal) : null;

  return (
    <>
      <header className="mb-1.5 flex items-center gap-2.5">
        <div
          aria-hidden="true"
          className="grid size-11.5 flex-none place-items-center rounded-full border-3 border-white bg-gold text-candy-2xl shadow-candy-avatar"
        >
          {user?.avatarEmoji}
        </div>
        <div className="min-w-0 flex-1">
          {/* Both halves only just fit at 390 px; if they ever don't, the XP wraps whole. */}
          <div className="flex flex-wrap justify-between gap-x-0.5 text-candy-sm font-bold whitespace-nowrap">
            <span>{progress ? `Explorer, level ${progress.level}` : "Explorer"}</span>
            {progress && (
              <span>
                {formatNumber(progress.xp)} / {formatNumber(progress.next)} XP
              </span>
            )}
          </div>
          <div
            role="progressbar"
            aria-label="XP to the next level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ? Math.round(progress.fraction * 100) : undefined}
            className="mt-0.5 h-3.5 overflow-hidden rounded-full border-2 border-white bg-xp-track"
          >
            <i
              className="block h-full rounded-full xp-fill"
              style={{ width: `${(progress?.fraction ?? 0) * 100}%` }}
            />
          </div>
        </div>
        <div
          title="Quest points"
          className="whitespace-nowrap rounded-full bg-white px-3 pt-1 pb-0.5 text-candy-md font-extrabold text-plum shadow-candy-coins"
        >
          ⭐ {user ? formatNumber(user.qpTotal) : "—"} QP
        </div>
      </header>
      <div className="mb-1.5 flex flex-wrap items-center justify-end gap-2">
        <AuthHeaderActions />
        {user?.role === "admin" && (
          <Link
            href="/admin"
            className="tap-target rounded-full bg-white px-3 pt-1 pb-0.5 text-candy-sm font-extrabold text-plum shadow-candy-coins"
          >
            🛠 Admin
          </Link>
        )}
      </div>
    </>
  );
}
