"use client";

import { useEffect, useId, useRef, useState } from "react";
import { currentRole, setMockRole } from "@/lib/api/mock/adapter";
import { clearMockQuests, resetMockDb } from "@/lib/api/mock/db";
import type { Role } from "@/lib/api/types";

const ROLES: Role[] = ["player", "admin"];

const OPTION =
  "tap-target rounded-full px-3 pt-1 pb-0.5 text-candy-sm font-bold aria-pressed:bg-purple aria-pressed:text-white bg-chip text-ink";

/**
 * Dev-only floating menu: switch the mock role cookie, clear every quest
 * (to see empty states) or reset the mock data. Each reloads so every screen starts from the new state. The root
 * layout renders it only when devToolsEnabled is true.
 */
export function DevMenu() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    }
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function setRole(role: Role) {
    setMockRole(role);
    window.location.reload();
  }

  function reset() {
    resetMockDb();
    window.location.reload();
  }

  function clearQuests() {
    clearMockQuests();
    window.location.reload();
  }

  // Read only once open, so the server render never depends on the cookie.
  const role = open ? currentRole() : null;

  return (
    <div
      ref={rootRef}
      className="fixed bottom-[calc(96px+env(safe-area-inset-bottom,0px))] left-3 z-6"
    >
      {open && (
        <div
          id={panelId}
          className="absolute bottom-full left-0 mb-2 w-56 rounded-candy-label border-3 border-white bg-card p-3 text-ink shadow-candy-nav"
        >
          <p className="mb-1.5 text-candy-xs font-extrabold text-muted">Mock role</p>
          <div className="mb-3 flex gap-2">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                className={OPTION}
                onClick={() => setRole(r)}
              >
                {r === "admin" ? "🛠️ Admin" : "🧑🏾 Player"}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" className={`${OPTION} w-full`} onClick={clearQuests}>
              🧹 Clear all quests
            </button>
            <button type="button" className={`${OPTION} w-full`} onClick={reset}>
              ♻️ Reset mock data
            </button>
          </div>
        </div>
      )}
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="tap-target rounded-full bg-plum px-3 pt-1 pb-0.5 text-candy-xs font-extrabold text-white shadow-candy-badge"
      >
        🛠 Dev
      </button>
    </div>
  );
}
