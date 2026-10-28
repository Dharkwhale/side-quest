"use client";

import { useEffect, useRef } from "react";
import { syncSessionFromApi } from "@/lib/auth/api";

/**
 * Optional cookie/Bearer check via /api/v1/me (e.g. older cookie sessions).
 * Google now lands on /auth/callback and stores a JWT like password login.
 */
export function AuthSessionSync() {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void syncSessionFromApi();
  }, []);
  return null;
}
