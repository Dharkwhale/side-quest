"use client";

import { useEffect, useRef } from "react";
import { syncSessionFromApi } from "@/lib/auth/api";

/**
 * After Google OAuth, the API sets `sq_session` and redirects into the app.
 * Pull that cookie session into our client store via /api/v1/me.
 * (Magic link now returns a JWT on button tap — no load-time verify.)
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
