"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** How long a toast stays up, as in the prototype. */
const TOAST_MS = 2600;

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast | null>(null);

const TONES = {
  candy: "rounded-full bg-plum px-4.5 pt-2.5 pb-2 font-extrabold text-white shadow-candy-toast",
  // Flat for the admin area: no candy shadow.
  admin:
    "rounded-admin bg-admin-primary px-4 pt-2 pb-1.5 text-sm font-bold text-admin-on-primary",
} as const;

/**
 * Hosts the single top-centre toast. Mounted once in the root Providers; the
 * admin layout nests its own with tone="admin", so admin screens get the
 * flat style through the same useToast().
 */
export function ToastProvider({
  children,
  tone = "candy",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback<ShowToast>((next) => {
    setMessage(next);
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), TOAST_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        className={`fixed top-[calc(16px+env(safe-area-inset-top,0px))] left-1/2 z-30 max-w-[90vw] -translate-x-1/2 text-center ${TONES[tone]} transition-[translate,visibility] duration-300 motion-reduce:transition-none ${
          shown ? "visible translate-y-0" : "invisible -translate-y-[150%]"
        }`}
      >
        {message}
      </div>
    </ToastContext.Provider>
  );
}

/** Returns toast(message), which shows the toast for 2.6 s. */
export function useToast(): ShowToast {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast must be used inside ToastProvider");
  return toast;
}
