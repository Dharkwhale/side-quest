import type { ReactNode } from "react";
import { ToastProvider } from "@/components/candy/Toast";

/**
 * Admin area chrome only (theme + toasts). Auth lives on /admin/sign-in and
 * in the (console) layout gate — JWT role can't be checked in this server
 * layout because the token is in localStorage.
 */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-theme min-h-dvh bg-admin-bg text-admin-text">
      <ToastProvider tone="admin">{children}</ToastProvider>
    </div>
  );
}
