// Live Auth API. Paths match the Postman "Side Quest API / Auth" collection.
// Login / signup-verify / magic-link-verify return `{ token, user_id }` and
// also set `sq_session`. Google redirects to /auth/callback?token=… which
// exchanges the one-time token via the same magic-link verify endpoint.

import { ApiError, type ErrorCode } from "@/lib/api/types";
import type { AuthSession } from "./session";
import { getAccessToken, useAuthSession } from "./session";

export function apiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "";
  if (!base) {
    throw new Error('NEXT_PUBLIC_API_BASE_URL is not set (e.g. "https://side-quest-rm6i.onrender.com")');
  }
  return base;
}

function sessionFrom(body: { token: string; user_id: string }): AuthSession {
  return { token: body.token, userId: body.user_id, cookieSession: true };
}

async function parseError(res: Response): Promise<never> {
  let message = `Request failed (${res.status})`;
  let code: ErrorCode = "VALIDATION";
  try {
    const json = (await res.json()) as {
      error?: { code?: string; message?: string };
      message?: string;
    };
    if (json.error?.message) message = json.error.message;
    else if (json.message) message = json.message;
    if (json.error?.code && isErrorCode(json.error.code)) code = json.error.code;
  } catch {
    /* empty or non-JSON */
  }
  throw new ApiError(code, message);
}

function isErrorCode(value: string): value is ErrorCode {
  return (
    value === "NOT_FOUND" ||
    value === "FORBIDDEN" ||
    value === "VALIDATION" ||
    value === "QUEST_FULL" ||
    value === "NOT_LIVE" ||
    value === "DUPLICATE" ||
    value === "LIMIT_REACHED" ||
    value === "CONFLICT"
  );
}

async function request(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      ...rest,
      credentials: "include",
      headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(
      "VALIDATION",
      `Can’t reach the API at ${apiBase()}. Is it running?`,
    );
  }
  if (!res.ok) await parseError(res);
  return res;
}

async function requestSession(
  path: string,
  init: RequestInit & { json?: unknown },
): Promise<AuthSession> {
  const res = await request(path, init);
  const body = (await res.json()) as { token: string; user_id: string };
  const session = sessionFrom(body);
  useAuthSession.getState().setSession(session);
  return session;
}

/**
 * After magic-link / Google redirect, the API has set `sq_session` but the
 * SPA has no JWT yet. Confirm the cookie (and any Bearer) via /api/v1/me.
 */
export async function syncSessionFromApi(): Promise<boolean> {
  try {
    const headers = new Headers();
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${apiBase()}/api/v1/me`, {
      credentials: "include",
      headers,
    });
    if (!res.ok) {
      // Only clear after persist has rehydrated. Clearing while the store is
      // still empty wipes a JWT that hasn't been read from localStorage yet.
      if (!token && useAuthSession.persist.hasHydrated()) {
        useAuthSession.getState().clearSession();
      }
      return false;
    }
    const me = (await res.json()) as { id: string };
    const prev = useAuthSession.getState();
    useAuthSession.getState().setSession({
      token: prev.token,
      userId: me.id,
      cookieSession: true,
    });
    return true;
  } catch {
    return false;
  }
}

/** POST /api/v1/auth/login → { token, user_id } */
export function login(email: string, password: string): Promise<AuthSession> {
  return requestSession("/api/v1/auth/login", {
    method: "POST",
    json: { email, password },
  });
}

/** POST /api/v1/auth/signup → 204 (not signed in yet). */
export async function signup(input: {
  email: string;
  password: string;
  name: string;
}): Promise<void> {
  await request("/api/v1/auth/signup", { method: "POST", json: input });
}

/** POST /api/v1/auth/signup/verify → { token, user_id } */
export function verifySignup(email: string, code: string): Promise<AuthSession> {
  return requestSession("/api/v1/auth/signup/verify", {
    method: "POST",
    json: { email, code },
  });
}

/** POST /api/v1/auth/password/forgot */
export async function forgotPassword(email: string): Promise<void> {
  await request("/api/v1/auth/password/forgot", {
    method: "POST",
    json: { email },
  });
}

/** POST /api/v1/auth/password/reset */
export async function resetPassword(token: string, password: string): Promise<void> {
  await request("/api/v1/auth/password/reset", {
    method: "POST",
    json: { token, password },
  });
}

/** POST /api/v1/auth/magic-link — email contains FRONTEND_URL/magic-link?token&redirect */
export async function requestMagicLink(email: string, redirect: string): Promise<void> {
  await request("/api/v1/auth/magic-link", {
    method: "POST",
    json: { email, redirect },
  });
}

/** POST /api/v1/auth/magic-link/verify → { token, user_id } (same shape as login). */
export function verifyMagicLink(token: string): Promise<AuthSession> {
  return requestSession("/api/v1/auth/magic-link/verify", {
    method: "POST",
    json: { token },
  });
}

/** Browser navigation target for Google OAuth. */
export function googleStartUrl(redirect: string): string {
  const q = new URLSearchParams({ redirect });
  // q already includes the "redirect=" key — do not prefix it again.
  return `${apiBase()}/api/v1/auth/google?${q}`;
}

/** Same as googleStartUrl, or null if NEXT_PUBLIC_API_BASE_URL is missing. */
export function googleStartUrlOrNull(redirect: string): string | null {
  try {
    return googleStartUrl(redirect);
  } catch {
    return null;
  }
}

/** POST /api/v1/auth/logout — clears local session even if the network call fails. */
export async function logout(): Promise<void> {
  try {
    await request("/api/v1/auth/logout", { method: "POST" });
  } finally {
    useAuthSession.getState().clearSession();
  }
}

/** Dev-only: POST /api/v1/auth/dev-login */
export function devLogin(email: string, name: string): Promise<AuthSession> {
  return requestSession("/api/v1/auth/dev-login", {
    method: "POST",
    json: { email, name },
  });
}
