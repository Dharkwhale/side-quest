import type { ReactNode } from "react";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminShell } from "@/components/admin/AdminShell";

/**
 * Signed-in admin console. AdminAuthGate sends everyone else to
 * /admin/sign-in before the shell renders.
 */
export default function AdminConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <AdminAuthGate>
      <AdminShell>{children}</AdminShell>
    </AdminAuthGate>
  );
}
