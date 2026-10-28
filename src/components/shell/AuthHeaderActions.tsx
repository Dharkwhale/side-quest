"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { logout } from "@/lib/auth/api";
import { isSignedIn, useAuthSession } from "@/lib/auth/session";
import { signInHref } from "@/lib/auth/returnTo";

const noSubscribe = () => () => {};

/** Sign in / Sign out for the player header. Hydration-safe. */
export function AuthHeaderActions() {
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const token = useAuthSession((s) => s.token);
  const cookieSession = useAuthSession((s) => s.cookieSession);
  const router = useRouter();

  if (!mounted) {
    return <span className="min-h-11 w-16" aria-hidden="true" />;
  }

  // Google may set cookieSession with no JWT — must include both.
  if (isSignedIn({ token, cookieSession })) {
    return (
      <button
        type="button"
        className="tap-target rounded-full bg-white px-3 pt-1 pb-0.5 text-candy-sm font-extrabold text-plum shadow-candy-coins"
        onClick={async () => {
          await logout();
          router.refresh();
        }}
      >
        Sign out
      </button>
    );
  }

  return (
    <Link
      href={signInHref()}
      className="tap-target rounded-full bg-white px-3 pt-1 pb-0.5 text-candy-sm font-extrabold text-plum shadow-candy-coins"
    >
      Sign in
    </Link>
  );
}
