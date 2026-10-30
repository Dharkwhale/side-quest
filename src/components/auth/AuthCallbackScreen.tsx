"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { verifyMagicLink } from "@/lib/auth/api";
import { safeReturnTo } from "@/lib/auth/returnTo";
import { AuthBrand, AuthCard } from "./AuthChrome";

/** Failed Google exchange: keep admins on the admin sign-in page. */
function googleFailHref(returnTo: string): string {
  if (returnTo === "/admin" || returnTo.startsWith("/admin/")) {
    return "/admin/sign-in?error=google";
  }
  return "/sign-in?error=google";
}

/**
 * Google OAuth return: FRONTEND_URL/auth/callback?token=…&redirect=…
 * Exchange the one-time token immediately (this URL is never emailed /
 * previewed, unlike /magic-link). Reuses POST …/magic-link/verify.
 *
 * sessionStorage guards against a second exchange of the same one-time
 * token (remount / Strict Mode), which would 400 and bounce to error=google
 * even after a successful first call.
 */
export function AuthCallbackScreen({
  token,
  redirect,
}: {
  token?: string | null;
  redirect?: string | null;
}) {
  const router = useRouter();
  const returnTo = safeReturnTo(redirect);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const failHref = googleFailHref(returnTo);

    const value = token?.trim();
    if (!value) {
      router.replace(failHref);
      return;
    }

    const storageKey = `sq-google-cb:${value}`;
    const prior = sessionStorage.getItem(storageKey);
    if (prior === "ok") {
      router.replace(returnTo);
      return;
    }
    if (prior === "busy") {
      return;
    }

    sessionStorage.setItem(storageKey, "busy");

    void (async () => {
      try {
        await verifyMagicLink(value);
        sessionStorage.setItem(storageKey, "ok");
        router.replace(returnTo);
      } catch {
        if (sessionStorage.getItem(storageKey) === "ok") {
          router.replace(returnTo);
          return;
        }
        sessionStorage.removeItem(storageKey);
        router.replace(failHref);
      }
    })();
  }, [token, returnTo, router]);

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBrand subtitle="Signing you in" />
      <AuthCard>
        <p className="text-candy-lg font-medium" aria-live="polite">
          Finishing Google sign-in…
        </p>
      </AuthCard>
    </div>
  );
}
