import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchQuests } from "./quests";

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

describe("fetchQuests", () => {
  it("GETs /api/v1/quests and maps the body", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "q1",
            title: "Beach hop",
            category: "beach",
            level: 3,
            visibility: "public",
            scheduled_at: null,
            self_paced: true,
            budget: "15k_30k",
            duration_text: "Full day",
            cap: 12,
            player_count: 4,
            creator: {
              id: "u1",
              handle: "demo_amaka",
              first_name: "Amaka",
              avatar_emoji: "🦄",
            },
            stops: [],
            my_status: null,
            based_on: null,
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const quests = await fetchQuests();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(quests[0]).toMatchObject({
      id: "q1",
      title: "Beach hop",
      category: "beach",
      isLive: true,
      creator: { name: "Amaka" },
    });
  });

  it("forwards category as a query param", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await fetchQuests({ category: "food" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests?category=food",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("maps photo filter to API photography", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await fetchQuests({ category: "photo" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests?category=photography",
      expect.objectContaining({ credentials: "include" }),
    );
  });
});
