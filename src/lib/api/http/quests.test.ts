import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchQuest, fetchQuests } from "./quests";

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

describe("fetchQuest", () => {
  it("GETs /api/v1/quests/:id and maps detail", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "q1",
          title: "Sunset and suya",
          category: "date",
          level: 2,
          visibility: "public",
          scheduled_at: null,
          self_paced: true,
          budget: "5k_15k",
          duration_text: "3 hours",
          cap: 8,
          player_count: 1,
          creator: {
            id: "u1",
            handle: "demo_chidi",
            first_name: "Chidi",
            avatar_emoji: "🐼",
          },
          stops: [],
          my_status: null,
          based_on: null,
          description: "Catch the bridge at golden hour, then eat.",
          players: [
            {
              id: "u1",
              handle: "demo_chidi",
              first_name: "Chidi",
              avatar_emoji: "🐼",
            },
          ],
          whatsapp_url: null,
          my_check_ins: [],
          is_live: true,
          my_completed: false,
          is_creator: false,
          can_edit: false,
          hidden: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const quest = await fetchQuest("q1");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(quest).toMatchObject({
      id: "q1",
      description: "Catch the bridge at golden hour, then eat.",
      players: [{ firstName: "Chidi", avatarEmoji: "🐼" }],
      isLive: true,
    });
  });

  it("surfaces NOT_FOUND from the API", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Quest not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(fetchQuest("11111111-1111-4111-8111-111111111111")).rejects.toMatchObject({
      name: "ApiError",
      code: "NOT_FOUND",
    });
  });
});
