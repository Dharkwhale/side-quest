// Shared live-API fetch for resource clients (stops, later quests, etc.).
// Mirrors the Auth client's credentials + Bearer behaviour.

import { ApiError, type ErrorCode } from "@/lib/api/types";
import { getAccessToken } from "@/lib/auth/session";

export function apiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "";
  if (!base) {
    throw new Error('NEXT_PUBLIC_API_BASE_URL is not set (e.g. "https://side-quest-rm6i.onrender.com")');
  }
  return base;
}

export function hasLiveApiBase(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_API_BASE_URL?.trim());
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
    // Live Auth uses UNAUTHENTICATED; map onto FORBIDDEN for the app union.
    else if (json.error?.code === "UNAUTHENTICATED" || res.status === 401) {
      code = "FORBIDDEN";
    }
  } catch {
    /* empty or non-JSON */
  }
  if (res.status === 401) code = "FORBIDDEN";
  throw new ApiError(code, message);
}

/** GET/POST/… against the live API. Sends Bearer when a JWT is stored. */
export async function liveRequest(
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
