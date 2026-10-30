import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let cookieValue: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "sq-mock-role" && cookieValue ? { name, value: cookieValue } : undefined,
  }),
}));

const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

async function loadRequireAdmin(devToolsEnabled: boolean) {
  vi.resetModules();
  vi.doMock("@/lib/devtools", () => ({ devToolsEnabled }));
  return (await import("./requireAdmin")).requireAdmin;
}

beforeEach(() => {
  redirect.mockClear();
});

afterEach(() => {
  vi.doUnmock("@/lib/devtools");
});

describe("requireAdmin", () => {
  it("lets an admin through while dev tools are on", async () => {
    cookieValue = "admin";
    const requireAdmin = await loadRequireAdmin(true);
    await expect(requireAdmin()).resolves.toBeUndefined();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects a player to admin sign-in", async () => {
    cookieValue = "player";
    const requireAdmin = await loadRequireAdmin(true);
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/admin/sign-in");
  });

  it("redirects an admin cookie while dev tools are off", async () => {
    cookieValue = "admin";
    const requireAdmin = await loadRequireAdmin(false);
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/admin/sign-in");
  });
});
