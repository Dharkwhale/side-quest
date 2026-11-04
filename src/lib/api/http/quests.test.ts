import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkIn,
  createQuest,
  deleteQuest,
  fetchQuest,
  fetchQuests,
  joinQuest,
  leaveQuest,
  mapApiCheckInResult,
  toApiCreateQuestBody,
  toApiUpdateQuestBody,
  updateQuest,
} from "./quests";

const detailBody = {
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
  player_count: 2,
  creator: {
    id: "u1",
    handle: "demo_chidi",
    first_name: "Chidi",
    avatar_emoji: "🐼",
  },
  stops: [],
  my_status: "joined" as const,
  based_on: null,
  description: "Catch the bridge.",
  players: [],
  whatsapp_url: "https://chat.whatsapp.com/demo",
  my_check_ins: [],
  is_live: true,
  my_completed: false,
  is_creator: false,
  can_edit: false,
  hidden: false,
};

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
      players: [{ firstName: "Chidi", avatarEmoji: "🐼", startedAt: null }],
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

describe("joinQuest / leaveQuest", () => {
  it("POSTs join then refetches detail", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "joined", player_count: 2, cap: 8 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(detailBody), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const quest = await joinQuest("q1");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.example.com/api/v1/quests/q1/join",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(quest.myStatus).toBe("joined");
    expect(quest.whatsappUrl).toBe("https://chat.whatsapp.com/demo");
  });

  it("sends waitlist: true when joining the waitlist", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "waitlist", player_count: 8, cap: 8 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...detailBody, my_status: "waitlist", whatsapp_url: null }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    await joinQuest("q1", { waitlist: true });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit & { body?: string };
    expect(JSON.parse(String(init.body))).toEqual({ waitlist: true });
  });

  it("POSTs leave then refetches detail", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "left", player_count: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...detailBody, my_status: null, whatsapp_url: null, player_count: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const quest = await leaveQuest("q1");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.example.com/api/v1/quests/q1/leave",
      expect.objectContaining({ method: "POST" }),
    );
    expect(quest.myStatus).toBe("none");
  });
});

describe("mapApiCheckInResult", () => {
  it("maps a verified GPS check-in and sums completion XP", () => {
    expect(
      mapApiCheckInResult({
        checked_in: true,
        verified: true,
        distance_m: 8,
        accuracy_m: 12,
        failure: null,
        xp_awarded: 20,
        quest_completed: true,
        completion_xp_awarded: 200,
      }),
    ).toEqual({
      verified: true,
      distanceM: 8,
      xpAwarded: 220,
      questCompleted: true,
    });
  });

  it("throws when the API did not record a check-in (too far)", () => {
    expect(() =>
      mapApiCheckInResult({
        checked_in: false,
        verified: false,
        distance_m: 14872,
        accuracy_m: 20,
        failure: "too_far",
        xp_awarded: 0,
        quest_completed: false,
        completion_xp_awarded: 0,
      }),
    ).toThrow(/too far/i);
  });

  it("throws a clear message for low_accuracy", () => {
    expect(() =>
      mapApiCheckInResult({
        checked_in: false,
        verified: false,
        distance_m: 12,
        accuracy_m: 180,
        failure: "low_accuracy",
        xp_awarded: 0,
        quest_completed: false,
        completion_xp_awarded: 0,
      }),
    ).toThrow(/accurate enough/i);
  });
});

describe("checkIn", () => {
  it("POSTs snake_case body and maps the result", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          checked_in: true,
          verified: false,
          distance_m: null,
          accuracy_m: null,
          failure: null,
          xp_awarded: 0,
          quest_completed: false,
          completion_xp_awarded: 0,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const result = await checkIn("q1", {
      stopId: "stop-1",
      lat: null,
      lng: null,
      accuracy: null,
      unverified: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1/check-ins",
      expect.objectContaining({ method: "POST" }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({
      stop_id: "stop-1",
      lat: null,
      lng: null,
      accuracy: null,
      unverified: true,
    });
    expect(result).toEqual({
      verified: false,
      distanceM: null,
      xpAwarded: 0,
      questCompleted: false,
    });
  });
});

const createInput = {
  title: "Yaba to Lekki food crawl",
  description: "Suya first, then art to walk it off.",
  category: "food" as const,
  scheduledAt: null,
  cap: null,
  budget: "5k_15k" as const,
  durationText: "Half a day",
  whatsappUrl: "https://chat.whatsapp.com/AbCdEfGhIjK",
  visibility: "public" as const,
  stops: [
    { stopId: "stop-a", estTimeText: "1 hr" },
    { stopId: "stop-b", estTimeText: "2 hrs", tip: "Start at the top." },
  ],
};

describe("toApiCreateQuestBody / toApiUpdateQuestBody", () => {
  it("serializes create fields to snake_case and maps photo", () => {
    expect(toApiCreateQuestBody(createInput)).toEqual({
      title: "Yaba to Lekki food crawl",
      description: "Suya first, then art to walk it off.",
      category: "food",
      scheduled_at: null,
      cap: null,
      budget: "5k_15k",
      duration_text: "Half a day",
      whatsapp_url: "https://chat.whatsapp.com/AbCdEfGhIjK",
      visibility: "public",
      stops: [
        { stop_id: "stop-a", est_time_text: "1 hr" },
        { stop_id: "stop-b", est_time_text: "2 hrs", tip: "Start at the top." },
      ],
    });
    expect(
      toApiCreateQuestBody({ ...createInput, category: "photo", basedOnQuestId: "origin-1" }),
    ).toMatchObject({
      category: "photography",
      based_on_quest_id: "origin-1",
    });
  });

  it("only sends defined update fields", () => {
    expect(toApiUpdateQuestBody({ title: "New title", budget: "15k_30k" })).toEqual({
      title: "New title",
      budget: "15k_30k",
    });
  });
});

describe("createQuest / updateQuest / deleteQuest", () => {
  it("POSTs create and maps the detail response", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          ...detailBody,
          id: "new-q",
          title: createInput.title,
          my_status: "joined",
          is_creator: true,
          can_edit: true,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const quest = await createQuest(createInput);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests",
      expect.objectContaining({ method: "POST" }),
    );
    expect(quest).toMatchObject({
      id: "new-q",
      title: createInput.title,
      myStatus: "joined",
      isCreator: true,
      canEdit: true,
    });
  });

  it("PATCHes update and maps the detail response", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ ...detailBody, title: "Yaba to Lekki food + art", budget: "15k_30k" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const quest = await updateQuest("q1", { title: "Yaba to Lekki food + art", budget: "15k_30k" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(quest.title).toBe("Yaba to Lekki food + art");
    expect(quest.budget).toBe("15k_30k");
  });

  it("DELETEs a quest", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteQuest("q1")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
