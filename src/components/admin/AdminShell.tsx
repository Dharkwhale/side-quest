"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { logout } from "@/lib/auth/api";
import { useSuggestions } from "@/lib/queries/suggestions";
import { APP_NAME } from "@/lib/tokens";
import { ADMIN_LINKS, activeLink } from "./nav";

const LINK =
  "flex min-h-11 items-center justify-between gap-2 rounded-admin-sm px-3 text-base font-semibold text-admin-on-primary/85 hover:bg-admin-hover hover:text-admin-on-primary aria-[current=page]:bg-admin-hover aria-[current=page]:text-admin-on-primary";

const SIGN_OUT_BTN =
  "flex min-h-11 w-full items-center rounded-admin-sm px-3 text-left text-base font-semibold text-admin-on-primary/85 hover:bg-admin-hover hover:text-admin-on-primary";

/** Clears the session and returns to admin sign-in. */
function useAdminSignOut(onDone?: () => void) {
  const router = useRouter();
  return async () => {
    onDone?.();
    await logout();
    router.replace("/admin/sign-in");
  };
}

/** The section links, shared by the desktop sidebar and the mobile drawer. */
function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeLink(pathname);
  const { data: pending } = useSuggestions();
  const signOut = useAdminSignOut(onNavigate);

  return (
    <nav aria-label="Admin" className="admin-on-dark flex flex-1 flex-col gap-1">
      <ul className="flex flex-col gap-1">
        {ADMIN_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={link.href === active.href ? "page" : undefined}
              onClick={onNavigate}
              className={LINK}
            >
              {link.label}
              {link.href === "/admin" && pending && pending.length > 0 && (
                <span className="rounded-full bg-admin-on-primary px-2 pt-0.5 text-sm font-bold text-admin-primary">
                  {pending.length}
                  <span className="sr-only"> pending</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-1">
        <Link href="/discover" onClick={onNavigate} className={LINK}>
          ← Back to app
        </Link>
        <button type="button" onClick={() => void signOut()} className={SIGN_OUT_BTN}>
          Sign out
        </button>
      </div>
    </nav>
  );
}

/** Compact Sign out for the mobile top bar (sidebar/drawer also have one). */
function MobileSignOut() {
  const signOut = useAdminSignOut();
  return (
    <button
      type="button"
      onClick={() => void signOut()}
      className="tap-target rounded-admin-sm px-3 pt-1 pb-0.5 text-sm font-semibold text-admin-on-primary hover:bg-admin-hover"
    >
      Sign out
    </button>
  );
}

/**
 * The admin frame. Desktop (lg and up): a fixed 240 px plum sidebar. Phones
 * and tablets: a plum top bar with the page title and a menu button that
 * opens the same links in a drawer.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const drawer = useRef<HTMLDivElement>(null);
  useFocusTrap(drawer, open, () => setOpen(false));

  // Close on any navigation, including back and forward.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  // Keep the page behind the drawer from scrolling.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-admin-sidebar flex-col gap-6 bg-admin-primary px-4 pt-[calc(24px+env(safe-area-inset-top,0px))] pb-[calc(20px+env(safe-area-inset-bottom,0px))] lg:flex">
        <p className="px-3 text-xl font-extrabold text-admin-on-primary">
          {APP_NAME} <span className="font-semibold text-admin-on-primary/70">admin</span>
        </p>
        <AdminNav />
      </aside>

      <header className="admin-on-dark sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-admin-primary pr-3 pl-1 text-admin-on-primary lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={drawerId}
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="grid size-11 place-items-center rounded-admin-sm text-2xl hover:bg-admin-hover"
        >
          <span aria-hidden="true">☰</span>
        </button>
        <p className="min-w-0 flex-1 truncate text-lg font-bold">{activeLink(pathname).label}</p>
        <MobileSignOut />
      </header>

      {open && (
        <div
          className="fixed inset-0 z-20 bg-admin-scrim lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={drawer}
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Admin menu"
            className="admin-on-dark flex h-full w-admin-sidebar max-w-[85vw] flex-col gap-6 bg-admin-primary px-4 pt-[calc(12px+env(safe-area-inset-top,0px))] pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
          >
            <div className="flex items-center justify-between">
              <p className="px-3 text-xl font-extrabold text-admin-on-primary">{APP_NAME}</p>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="grid size-11 place-items-center rounded-admin-sm text-2xl text-admin-on-primary hover:bg-admin-hover"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <AdminNav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="px-4 pt-5 pb-[calc(32px+env(safe-area-inset-bottom,0px))] sm:px-6 lg:ml-admin-sidebar lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-admin-content">{children}</div>
      </main>
    </>
  );
}
