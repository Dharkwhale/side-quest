import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MOCK_ROLE_COOKIE, resolveRole } from "./role";

/**
 * Second layer of admin protection, for server layouts and pages: anyone who
 * isn't an admin is redirected to Discover before anything renders. Server
 * only (it reads the request cookies).
 */
export async function requireAdmin(): Promise<void> {
  // TODO: replace with the real session role check.
  const store = await cookies();
  if (resolveRole(store.get(MOCK_ROLE_COOKIE)?.value) !== "admin") {
    redirect("/discover");
  }
}
