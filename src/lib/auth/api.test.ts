import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/types";
import {
  googleStartUrl,
  login,
  signup,
  verifyMagicLink,
  verifySignup,
} from "./api";
import { isSignedIn, useAuthSession } from "./session";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  localStorage.clear();
  useAuthSession.setState({ token: "", userId: "", cookieSession: false });
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("login", () => {
  it("stores token and user_id from a 200 body", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ token: "jwt-1", user_id: "u-1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const session = await login("a@b.co", "secret");
    expect(session).toEqual({ token: "jwt-1", userId: "u-1", cookieSession: true });
    expect(useAuthSession.getState()).toMatchObject({
      token: "jwt-1",
      userId: "u-1",
      cookieSession: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ email: "a@b.co", password: "secret" }),
      }),
    );
  });

  it("throws ApiError on failure", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "VALIDATION", message: "Bad password" } }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(login("a@b.co", "nope")).rejects.toEqual(new ApiError("VALIDATION", "Bad password"));
  });
});

describe("signup", () => {
  it("accepts 204 with no session", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await signup({ email: "a@b.co", password: "secret", name: "Pat" });
    expect(useAuthSession.getState().token).toBe("");
    expect(isSignedIn()).toBe(false);
  });
});

describe("verifySignup", () => {
  it("stores the session after a successful code", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ token: "jwt-2", user_id: "u-2" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(verifySignup("a@b.co", "123456")).resolves.toEqual({
      token: "jwt-2",
      userId: "u-2",
      cookieSession: true,
    });
    expect(useAuthSession.getState().token).toBe("jwt-2");
  });
});

describe("verifyMagicLink", () => {
  it("stores token and user_id from a 200 body", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ token: "jwt-magic", user_id: "u-m" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(verifyMagicLink("tok-1")).resolves.toEqual({
      token: "jwt-magic",
      userId: "u-m",
      cookieSession: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/magic-link/verify",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ token: "tok-1" }),
      }),
    );
  });
});

describe("googleStartUrl", () => {
  it("puts redirect once in the query string", () => {
    expect(googleStartUrl("/admin")).toBe(
      "https://api.example.com/api/v1/auth/google?redirect=%2Fadmin",
    );
    expect(googleStartUrl("/discover")).toBe(
      "https://api.example.com/api/v1/auth/google?redirect=%2Fdiscover",
    );
  });
});

describe("syncSessionFromApi", () => {
  it("marks cookieSession when /me succeeds without a stored JWT", async () => {
    const { syncSessionFromApi } = await import("./api");
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: "u-cookie" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(syncSessionFromApi()).resolves.toBe(true);
    expect(useAuthSession.getState()).toMatchObject({
      userId: "u-cookie",
      cookieSession: true,
    });
    expect(isSignedIn()).toBe(true);
  });

  it("does not clearSession on a failed /me before persist has hydrated", async () => {
    const { syncSessionFromApi } = await import("./api");
    const clearSpy = vi.spyOn(useAuthSession.getState(), "clearSession");
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(false);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(syncSessionFromApi()).resolves.toBe(false);
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it("clears an empty session after hydrate when /me fails", async () => {
    const { syncSessionFromApi } = await import("./api");
    const clearSpy = vi.spyOn(useAuthSession.getState(), "clearSession");
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(true);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(syncSessionFromApi()).resolves.toBe(false);
    expect(clearSpy).toHaveBeenCalled();
  });
});
