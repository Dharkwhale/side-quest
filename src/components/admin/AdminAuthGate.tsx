"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMe } from "@/lib/queries/me";
import { MOCK_ROLE_COOKIE, resolveRole } from "@/lib/auth/role";
import { isSignedIn, useAuthSession } from "@/lib/auth/session";
import { devToolsEnabled } from "@/lib/devtools";

function mockRoleIsAdmin(): boolean {
  if (!devToolsEnabled || typeof document === "undefined") return false;
  const raw = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${MOCK_ROLE_COOKIE}=`));
  return resolveRole(raw?.slice(MOCK_ROLE_COOKIE.length + 1)) === "admin";
}

function subscribeAuthHydration(onStoreChange: () => void) {
  return useAuthSession.persist.onFinishHydration(onStoreChange);
}

/**
 * Client gate for /admin console routes. Unsigned visitors go to
 * /admin/sign-in. Signed-in non-admins are bounced to Discover — there is no
 * Admin link in the player app. While DEV_TOOLS is on, the mock role cookie
 * still unlocks the shell for local UI work (live admin APIs still need
 * role=admin).
 */
export function AdminAuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const session = useAuthSession();
  const hydrated = useSyncExternalStore(
    subscribeAuthHydration,
    () => useAuthSession.persist.hasHydrated(),
    () => false,
  );
  const signedIn = isSignedIn(session);
  const mockAdmin = mockRoleIsAdmin();
  const me = useMe({ enabled: hydrated && signedIn && !mockAdmin });
  const liveAdmin = me.data?.user.role === "admin";

  useEffect(() => {
    if (!hydrated) return;
    if (mockAdmin) return;
    if (!signedIn) {
      router.replace("/admin/sign-in");
      return;
    }
    if (me.isError || (me.isSuccess && !liveAdmin)) {
      router.replace("/discover");
    }
  }, [hydrated, mockAdmin, signedIn, me.isError, me.isSuccess, liveAdmin, router]);

  if (!hydrated) {
    return <GateStatus label="Loading session" />;
  }
  if (mockAdmin) return <>{children}</>;
  if (!signedIn) return <GateStatus label="Redirecting to admin sign in" />;
  if (me.isPending) return <GateStatus label="Checking admin access" />;
  if (me.isError || !liveAdmin) {
    return <GateStatus label="Leaving admin" />;
  }
  return <>{children}</>;
}

function GateStatus({ label }: { label: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center px-4 text-admin-muted">
      <p className="text-base font-semibold">{label}…</p>
    </div>
  );
}
