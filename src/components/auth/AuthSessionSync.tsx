"use client";

import { useEffect, useRef } from "react";
import { syncSessionFromApi } from "@/lib/auth/api";
import { useAuthHydrated } from "@/lib/auth/session";

/**
 * Optional cookie/Bearer check via /api/v1/me (e.g. older cookie sessions).
 * Google now lands on /auth/callback and stores a JWT like password login.
 *
 * Must wait for localStorage rehydrate — calling /me too early with an empty
 * token can clearSession() and wipe the saved JWT (Join waitlist after refresh).
 */
export function AuthSessionSync() {
  const hydrated = useAuthHydrated();
  const ran = useRef(false);

  useEffect(() => {
    if (!hydrated || ran.current) return;
    ran.current = true;
    void syncSessionFromApi();
  }, [hydrated]);

  return null;
}
