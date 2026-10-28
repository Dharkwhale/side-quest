"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { verifyMagicLink } from "@/lib/auth/api";
import { safeReturnTo } from "@/lib/auth/returnTo";
import { AuthBrand, AuthCard } from "./AuthChrome";

/**
 * Google OAuth return: FRONTEND_URL/auth/callback?token=…&redirect=…
 * Exchange the one-time token immediately (this URL is never emailed /
 * previewed, unlike /magic-link). Reuses POST …/magic-link/verify.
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

    const value = token?.trim();
    if (!value) {
      router.replace("/sign-in?error=google");
      return;
    }

    void (async () => {
      try {
        await verifyMagicLink(value);
        router.replace(returnTo);
      } catch {
        router.replace("/sign-in?error=google");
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
