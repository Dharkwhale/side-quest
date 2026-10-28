// Soft-gate: if the player isn't signed in, send them to Sign in with a
// safe return path. Callers skip their mutation when this returns false.

import { signInHref } from "./returnTo";
import { isSignedIn } from "./session";

export interface AuthRouter {
  push: (href: string) => void;
}

function currentPath(): string {
  if (typeof window === "undefined") return "/discover";
  return `${window.location.pathname}${window.location.search}` || "/discover";
}

/**
 * @returns true if signed in (caller may continue); false if redirected.
 * @param returnTo defaults to the current browser path.
 */
export function requireAuth(router: AuthRouter, returnTo: string = currentPath()): boolean {
  if (isSignedIn()) return true;
  router.push(signInHref(returnTo));
  return false;
}
