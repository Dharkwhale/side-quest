"use client";

import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";

/**
 * A full-screen sheet on phones and a 440 px right-hand drawer from lg up.
 * Focus is trapped inside; Esc, a scrim tap and the × close it. Children own
 * the scrolling body and any footer.
 */
export function AdminDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(panel, open, onClose);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="admin-theme fixed inset-0 z-20 flex justify-end bg-admin-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-full w-full flex-col bg-admin-surface outline-none lg:w-admin-drawer lg:border-l lg:border-admin-border"
      >
        <div className="flex min-h-14 flex-none items-center justify-between gap-3 border-b border-admin-border pt-[env(safe-area-inset-top,0px)] pr-2 pl-4">
          <h2 id={titleId} className="text-xl font-bold text-admin-text">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-admin-sm text-2xl text-admin-muted hover:bg-admin-subtle"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
