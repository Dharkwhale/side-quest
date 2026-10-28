// Sanitize the ?next= return URL after sign-in so we never open an
// external redirect. Only same-app relative paths are allowed.

const DEFAULT_NEXT = "/discover";

/**
 * Accepts a relative path starting with a single `/` (not `//`).
 * Everything else falls back to Discover.
 */
export function safeReturnTo(next: string | null | undefined): string {
  if (!next) return DEFAULT_NEXT;
  const path = next.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
    return DEFAULT_NEXT;
  }
  return path;
}

export function signInHref(returnTo?: string | null): string {
  const next = safeReturnTo(returnTo);
  if (next === DEFAULT_NEXT) return "/sign-in";
  return `/sign-in?next=${encodeURIComponent(next)}`;
}
