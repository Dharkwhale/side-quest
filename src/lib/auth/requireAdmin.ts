import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MOCK_ROLE_COOKIE, resolveRole } from "./role";

/**
 * Legacy server-side admin check (mock role cookie, DEV_TOOLS only).
 * Console routes use AdminAuthGate + live /me instead — JWT isn't in cookies.
 * Kept for any remaining server callers; redirects to the admin sign-in page.
 */
export async function requireAdmin(): Promise<void> {
  const store = await cookies();
  if (resolveRole(store.get(MOCK_ROLE_COOKIE)?.value) !== "admin") {
    redirect("/admin/sign-in");
  }
}
