// Signed-in session for the live Auth API. Password login and magic-link
// verify return a JWT we keep in localStorage (and set `sq_session`).
// Google sets an HttpOnly `sq_session` only — we detect that via /api/v1/me.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const AUTH_SESSION_KEY = "sq-auth-session";

export interface AuthSession {
  token: string;
  userId: string;
  /** True after any successful live auth (JWT and/or Google cookie session). */
  cookieSession: boolean;
}

interface AuthSessionState extends AuthSession {
  setSession: (session: AuthSession) => void;
  clearSession: () => void;
}

const empty: AuthSession = { token: "", userId: "", cookieSession: false };

export const useAuthSession = create<AuthSessionState>()(
  persist(
    (set) => ({
      ...empty,
      setSession: (session) => set(session),
      clearSession: () => set(empty),
    }),
    {
      name: AUTH_SESSION_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        token: s.token,
        userId: s.userId,
        cookieSession: s.cookieSession,
      }),
    },
  ),
);

export function isSignedIn(
  session: Pick<AuthSession, "token" | "cookieSession"> = useAuthSession.getState(),
): boolean {
  return session.token.trim().length > 0 || session.cookieSession;
}

export function getAccessToken(): string | null {
  const token = useAuthSession.getState().token.trim();
  return token || null;
}
