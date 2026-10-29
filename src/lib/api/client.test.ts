import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveApiClient } from "./client";
import { createMockAdapter } from "./mock/adapter";
import { resetMockDb } from "./mock/db";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubLiveFetch(
  stopsBody: unknown = [],
  questsBody: unknown = [],
  questDetailBody: unknown = null,
) {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  let joined = false;
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    const method = String(init?.method ?? "GET").toUpperCase();
    if (/\/api\/v1\/quests\/[^/?]+\/join$/.test(url)) {
      joined = true;
      return new Response(JSON.stringify({ status: "joined", player_count: 3, cap: 8 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (/\/api\/v1\/quests\/[^/?]+\/leave$/.test(url)) {
      joined = false;
      return new Response(JSON.stringify({ status: "left", player_count: 2 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (/\/api\/v1\/quests\/[^/?]+\/check-ins$/.test(url)) {
      return new Response(
        JSON.stringify({
          checked_in: true,
          verified: true,
          distance_m: 12,
          accuracy_m: 10,
          failure: null,
          xp_awarded: 20,
          quest_completed: false,
          completion_xp_awarded: 0,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    const defaultDetail = {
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
      player_count: joined ? 3 : 2,
      creator: {
        id: "u1",
        handle: "demo_chidi",
        first_name: "Chidi",
        avatar_emoji: "🐼",
      },
      stops: [],
      my_status: joined ? "joined" : null,
      based_on: null,
      description: "Catch the bridge at golden hour, then eat.",
      players: [],
      whatsapp_url: joined ? "https://chat.whatsapp.com/demo" : null,
      my_check_ins: [],
      is_live: true,
      my_completed: false,
      is_creator: false,
      can_edit: false,
      hidden: false,
    };
    if (/\/api\/v1\/quests\/[^/?]+$/.test(url)) {
      if (method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      const detail = questDetailBody ?? defaultDetail;
      return new Response(JSON.stringify(detail), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/quests") || url.includes("/api/v1/quests?")) {
      if (method === "POST") {
        return new Response(
          JSON.stringify({
            ...defaultDetail,
            id: "new-q",
            title: "Created quest",
            my_status: "joined",
            is_creator: true,
            can_edit: true,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify(questsBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/me")) {
      return new Response(
        JSON.stringify({
          id: "u-me",
          email: "me@example.com",
          name: "Me",
          handle: "me",
          avatar_emoji: "🦊",
          role: "player",
          xp_total: 40,
          qp_total: 5,
          level: 1,
          quests: { created: [], joined: [], past: [] },
          suggestions: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.endsWith("/api/v1/suggestions") && method === "POST") {
      const payload = JSON.parse(String(init?.body ?? "{}")) as {
        name?: string;
        area_id?: number;
        category?: string;
        reason?: string;
        has_visited?: boolean;
      };
      const areaName =
        payload.area_id === 2 ? "Ikeja" : payload.area_id === 1 ? "Yaba" : "Unknown";
      return new Response(
        JSON.stringify({
          id: "sug-1",
          name: payload.name ?? "Suggested",
          area: areaName,
          category: payload.category ?? "food",
          reason: payload.reason ?? "",
          has_visited: payload.has_visited ?? false,
          status: "pending",
          reject_reason: null,
          stop_id: null,
          qp_awarded: 0,
          created_at: "2026-10-29T00:00:00.000Z",
          reviewed_at: null,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.endsWith("/api/v1/admin/suggestions")) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/admin/stops")) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/admin/quests")) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/admin/check-ins")) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/v1/regions")) {
      return new Response(
        JSON.stringify([
          {
            id: 1,
            name: "Mainland",
            icon: "🏙️",
            sort_order: 1,
            city: "Lagos",
            areas: [
              { id: 1, name: "Yaba" },
              { id: 2, name: "Ikeja" },
            ],
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.endsWith("/api/v1/stops")) {
      return new Response(JSON.stringify(stopsBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.includes("/api/v1/stops/")) {
      return new Response(
        JSON.stringify({
          id: "s1",
          name: "Test",
          icon: "🍢",
          category: "food",
          tip: "",
          lat: 0,
          lng: 0,
          area: { id: 1, name: "Yaba" },
          region: { id: 1, name: "Mainland", icon: "🏙️", sort_order: 1 },
          is_partner: false,
          partner_perk: null,
          discovered_by_handle: null,
          status: "live",
          quests: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    throw new Error(`unexpected fetch: ${url}`);
  });
  return fetchMock;
}

const ikejaSuggestion = {
  name: "Ikeja City Mall",
  areaId: "ikeja",
  category: "random" as const,
  reason: "nice place to be",
  hasVisited: true,
};

describe("resolveApiClient", () => {
  beforeEach(() => {
    resetMockDb();
  });

  it("returns the mock adapter for mock when no live API base", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    const client = resolveApiClient("mock");
    expect(client.getQuests).toBeTypeOf("function");
    expect(client.getRegions).toBeTypeOf("function");
  });

  it("falls back to the mock adapter and warns once when unset", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveApiClient(undefined);
    resolveApiClient(undefined);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("hybrids live Discover + stops/regions when NEXT_PUBLIC_API_BASE_URL is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
    const fetchMock = stubLiveFetch(
      [],
      [
        {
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
          my_status: null,
          based_on: null,
        },
      ],
    );

    const client = resolveApiClient("mock");
    await expect(client.getQuests()).resolves.toMatchObject([
      { id: "q1", title: "Sunset and suya", creator: { name: "Chidi" } },
    ]);
    await expect(client.getQuest("q1")).resolves.toMatchObject({
      id: "q1",
      description: "Catch the bridge at golden hour, then eat.",
      players: [],
      whatsappUrl: null,
    });
    await expect(client.getMe()).resolves.toMatchObject({
      user: { handle: "me", xpTotal: 40, qpTotal: 5, avatarEmoji: "🦊" },
    });
    await expect(client.joinQuest("q1")).resolves.toMatchObject({
      id: "q1",
      myStatus: "joined",
      whatsappUrl: "https://chat.whatsapp.com/demo",
    });
    await expect(client.leaveQuest("q1")).resolves.toMatchObject({
      id: "q1",
      myStatus: "none",
      whatsappUrl: null,
    });
    await expect(
      client.checkIn("q1", { stopId: "s1", lat: 6.5, lng: 3.3, accuracy: 10 }),
    ).resolves.toMatchObject({ verified: true, xpAwarded: 20, distanceM: 12 });
    await expect(
      client.createQuest({
        title: "Created quest",
        description: "A live create.",
        category: "food",
        scheduledAt: null,
        cap: null,
        budget: "5k_15k",
        durationText: "Half a day",
        whatsappUrl: "https://chat.whatsapp.com/AbCdEfGhIjK",
        visibility: "public",
        stops: [{ stopId: "stop-a", estTimeText: "1 hr" }],
      }),
    ).resolves.toMatchObject({
      id: "new-q",
      title: "Created quest",
      isCreator: true,
      canEdit: true,
    });
    await expect(
      client.updateQuest("q1", { title: "Sunset and suya" }),
    ).resolves.toMatchObject({ id: "q1", title: "Sunset and suya" });
    await expect(client.deleteQuest("q1")).resolves.toBeUndefined();
    await expect(
      client.createSuggestion({
        name: "My cousin's kitchen",
        areaId: "ikeja",
        category: "food",
        reason: "Best jollof.",
        hasVisited: true,
      }),
    ).resolves.toMatchObject({
      id: "sug-1",
      name: "My cousin's kitchen",
      areaId: "ikeja",
      status: "pending",
    });
    await expect(client.getSuggestions()).resolves.toEqual([]);
    await expect(client.getAdminStops()).resolves.toEqual([]);
    await expect(client.getAdminQuests()).resolves.toEqual([]);
    await expect(client.getUnverifiedCheckIns()).resolves.toEqual([]);
    await expect(client.getRegions()).resolves.toMatchObject([
      { id: "main", areas: [{ id: "yaba", apiId: 1 }, { id: "ikeja", apiId: 2 }] },
    ]);
    await expect(client.getStops()).resolves.toEqual([]);
    await expect(client.getStop("s1")).resolves.toMatchObject({ id: "s1", regionId: "main" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ method: "PATCH", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1",
      expect.objectContaining({ method: "DELETE", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1/join",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1/leave",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/quests/q1/check-ins",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/me",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/suggestions",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/suggestions",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/stops",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/quests",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/check-ins",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/regions",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/stops",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/stops/s1",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("hybrid suggest posts to the live API with a numeric area_id", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
    const fetchMock = stubLiveFetch([]);
    const hybrid = resolveApiClient("mock");
    await expect(hybrid.createSuggestion(ikejaSuggestion)).resolves.toMatchObject({
      name: "Ikeja City Mall",
      areaId: "ikeja",
      status: "pending",
    });
    const suggestCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/v1/suggestions") &&
        String((init as RequestInit | undefined)?.method).toUpperCase() === "POST",
    );
    expect(suggestCall).toBeDefined();
    expect(JSON.parse(String((suggestCall?.[1] as RequestInit).body))).toEqual({
      name: "Ikeja City Mall",
      category: "random",
      area_id: 2,
      reason: "nice place to be",
      has_visited: true,
    });

    // Pure mock still blocks the seeded stop.
    resetMockDb();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    const mock = createMockAdapter({ latency: () => 0 });
    await expect(mock.createSuggestion(ikejaSuggestion)).rejects.toThrow(
      /Ikeja City Mall is already on the map/,
    );
  });

  it("hybrid suggest surfaces a live DUPLICATE error", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
    const fetchMock = stubLiveFetch([]);
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method ?? "GET").toUpperCase();
      if (url.endsWith("/api/v1/regions")) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              name: "Mainland",
              icon: "🏙️",
              sort_order: 1,
              city: "Lagos",
              areas: [{ id: 2, name: "Ikeja" }],
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/api/v1/suggestions") && method === "POST") {
        return new Response(
          JSON.stringify({
            error: { code: "DUPLICATE", message: "Ikeja City Mall is already on the map" },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    const client = resolveApiClient("mock");
    await expect(client.createSuggestion(ikejaSuggestion)).rejects.toThrow(
      /Ikeja City Mall is already on the map/,
    );
  });

  it("refuses http until the adapter exists", () => {
    expect(() => resolveApiClient("http")).toThrow("http adapter not built yet");
  });

  it("refuses unknown modes", () => {
    expect(() => resolveApiClient("graphql")).toThrow("Unknown NEXT_PUBLIC_API_MODE");
  });
});
