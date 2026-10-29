import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMe } from "./me";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fetchMe", () => {
  it("GETs /api/v1/me and maps the body", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "u1",
          email: "dev@example.com",
          name: "Dev",
          handle: "dev",
          avatar_emoji: "🛠️",
          role: "admin",
          xp_total: 0,
          qp_total: 10,
          level: 1,
          quests: { created: [], joined: [], past: [] },
          suggestions: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const me = await fetchMe();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/me",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(me.user).toMatchObject({
      handle: "dev",
      role: "admin",
      qpTotal: 10,
      avatarEmoji: "🛠️",
    });
  });
});
