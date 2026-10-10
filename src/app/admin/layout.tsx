import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ToastProvider } from "@/components/candy/Toast";
import { requireAdmin } from "@/lib/auth/requireAdmin";

/**
 * The admin area: its own shell and look, none of the player chrome. Checks
 * the role itself, so it never relies on proxy.ts alone.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin-theme min-h-dvh bg-admin-bg">
      <ToastProvider tone="admin">
        <AdminShell>{children}</AdminShell>
      </ToastProvider>
    </div>
  );
}
