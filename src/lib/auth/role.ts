// The one place a role is decided. While the API is mocked there's no real
// session, so the dev-only "sq-mock-role" cookie stands in for it, and only
// when dev tools are on. With dev tools off everyone is a player, so a
// hand-set cookie can never open the admin area in production.
// No browser or Node APIs here: proxy.ts imports this too.

import type { Role } from "@/lib/api/types";
import { devToolsEnabled } from "@/lib/devtools";

export const MOCK_ROLE_COOKIE = "sq-mock-role";

/** The role for a mock-role cookie value; always player while dev tools are off. */
export function resolveRole(
  cookieValue: string | undefined,
  devTools: boolean = devToolsEnabled,
): Role {
  if (!devTools) return "player";
  return cookieValue === "admin" ? "admin" : "player";
}
