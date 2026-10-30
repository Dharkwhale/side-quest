"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/auth/api";
import { APP_NAME } from "@/lib/tokens";
import { adminButton, adminCard } from "./ui";

/**
 * Shown when a signed-in non-admin hits the console or finishes admin
 * sign-in with a player account. Stays in the admin chrome (not Discover).
 */
export function AdminForbiddenScreen() {
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <p className="text-sm font-bold tracking-wide text-admin-muted uppercase">
          {APP_NAME}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-admin-text">Access denied</h1>
      </div>

      <div className={`${adminCard} px-5 py-8 text-center`}>
        <p className="text-base text-admin-muted" role="alert">
          This account isn’t an admin. Sign in with an admin account, or go back
          to the player app.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            className={adminButton.primary}
            onClick={() => {
              void (async () => {
                await logout();
                router.replace("/admin/sign-in");
              })();
            }}
          >
            Try another account
          </button>
          <Link href="/discover" className={adminButton.secondary}>
            Back to the app
          </Link>
        </div>
      </div>
    </div>
  );
}
