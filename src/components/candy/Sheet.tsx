"use client";

import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface SheetProps {
  /** Whether the sheet is showing. */
  open: boolean;
  /** Called on Esc, a scrim tap, or any close control inside. */
  onClose: () => void;
  /** Accessible name, when there's no visible heading to point at. */
  label?: string;
  /** Id of the visible heading that names the sheet. Preferred over label. */
  labelledBy?: string;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
}

/**
 * Bottom sheet over a scrim. While open, focus is trapped inside, Esc and a
 * scrim tap close it, and on close focus returns to whatever opened it.
 */
export function Sheet({ open, onClose, label, labelledBy, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const root = panel.current;
    if (root) (focusables(root)[0] ?? root).focus({ preventScroll: true });

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = focusables(root);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !root.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-110 animate-sheet-up overflow-y-auto rounded-t-candy-sheet border-t-4 border-white bg-sheet px-4.5 pt-4.5 pb-[calc(22px+env(safe-area-inset-bottom,0px))] text-ink outline-none motion-reduce:animate-none"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
