"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** How long a toast stays up, as in the prototype. */
const TOAST_MS = 2600;

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast | null>(null);

/** Hosts the single top-centre toast. Mounted once in the root Providers. */
export function ToastProvider({ children }: { children: ReactNode }) {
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
        className={`fixed top-[calc(16px+env(safe-area-inset-top,0px))] left-1/2 z-30 max-w-[90vw] -translate-x-1/2 rounded-full bg-plum px-4.5 pt-2.5 pb-2 text-center font-extrabold text-white shadow-candy-toast transition-[translate,visibility] duration-300 motion-reduce:transition-none ${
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
