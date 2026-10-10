import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/requireAdmin";

/** The admin area. Checks the role itself, so it never relies on proxy.ts alone. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <div className="admin-theme">{children}</div>;
}
