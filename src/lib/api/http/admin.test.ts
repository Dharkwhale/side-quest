import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  approveCheckIn,
  approveSuggestion,
  fetchAdminQuests,
  fetchAdminStops,
  fetchAdminSuggestions,
  fetchUnverifiedCheckIns,
  mapApiAdminCheckIn,
  mapApiAdminQuest,
  mapApiAdminSuggestion,
  rejectSuggestion,
  setQuestHidden,
  upsertStop,
} from "./admin";

const fetchMock = vi.fn<typeof fetch>();

const regionsBody = [
  {
    id: 1,
    name: "Mainland",
    icon: "🏙️",
    sort_order: 1,
    city: "Lagos",
    areas: [{ id: 1, name: "Yaba" }],
  },
];

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("mapApiAdminSuggestion", () => {
  it("maps nested area, suggester, and the first duplicate hint", () => {
    expect(
      mapApiAdminSuggestion({
        id: "sug-1",
        name: "Lekki Conservation Centre",
        area: { id: 13, name: "Tarkwa Bay" },
        region: "Ikoyi, VI and the harbour",
        category: "photography",
        reason: "Canopy walk.",
        has_visited: true,
        suggester: { id: "u1", handle: "tolu", name: "Tolu" },
        duplicate_hints: [
          { id: "stop-1", name: "Lekki Conservation", area: { id: 13, name: "Tarkwa Bay" } },
        ],
      }),
    ).toMatchObject({
      id: "sug-1",
      name: "Lekki Conservation Centre",
      areaId: "tarkwa-bay",
      areaName: "Tarkwa Bay",
      category: "photo",
      suggester: { handle: "tolu", name: "Tolu" },
      status: "pending",
      duplicateOf: {
        id: "stop-1",
        name: "Lekki Conservation",
        areaName: "Tarkwa Bay",
      },
    });
  });
});

describe("mapApiAdminQuest / mapApiAdminCheckIn", () => {
  it("maps slim admin quest rows", () => {
    expect(
      mapApiAdminQuest({
        id: "q1",
        title: "Saturday at Tarkwa Bay",
        category: "beach",
        visibility: "public",
        hidden: false,
        scheduled_at: "2026-10-22T09:00:00.000Z",
        creator_handle: "tolu",
        player_count: 1,
        cap: 8,
        created_at: "2026-10-15T20:38:59.048Z",
      }),
    ).toMatchObject({
      id: "q1",
      title: "Saturday at Tarkwa Bay",
      creator: { handle: "tolu" },
      playerCount: 1,
      hidden: false,
      scheduledAt: "2026-10-22T09:00:00.000Z",
    });
  });

  it("maps unverified check-in rows", () => {
    expect(
      mapApiAdminCheckIn({
        id: "c1",
        quest_id: "q1",
        quest_title: "Food crawl",
        stop_id: "s1",
        stop_name: "Nike Art Gallery",
        user: { id: "u1", handle: "kemi", name: "Kemi" },
        distance_m: null,
        accuracy_m: null,
        created_at: "2026-10-15T20:38:59.089Z",
      }),
    ).toMatchObject({
      id: "c1",
      questTitle: "Food crawl",
      stopName: "Nike Art Gallery",
      player: { handle: "kemi", name: "Kemi" },
      verified: false,
    });
  });
});

describe("admin HTTP", () => {
  it("GETs the review queue", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "sug-1",
            name: "Place",
            area: { id: 1, name: "Yaba" },
            category: "food",
            reason: "Good",
            has_visited: false,
            suggester: { handle: "dev", name: "Dev" },
            duplicate_hints: [],
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const rows = await fetchAdminSuggestions();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/suggestions",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(rows[0]?.name).toBe("Place");
  });

  it("approves a suggestion and returns a Stop shaped for the toast", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "sug-1",
          status: "approved",
          stop_id: "stop-new",
          qp_awarded: 50,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const stop = await approveSuggestion("sug-1", {
      lat: 6.4,
      lng: 3.5,
      icon: "🌿",
      name: "Lekki Conservation Centre",
      tip: "Go early",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/suggestions/sug-1/approve",
      expect.objectContaining({ method: "POST" }),
    );
    expect(stop).toMatchObject({ id: "stop-new", name: "Lekki Conservation Centre", icon: "🌿" });
  });

  it("rejects with a wire reason code", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "sug-1", status: "rejected" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    await rejectSuggestion("sug-1", "Not a public place");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ reason: "not_public" });
  });

  it("lists admin stops and upserts via POST with numeric area_id", async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/regions")) {
        return new Response(JSON.stringify(regionsBody), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/api/v1/admin/stops") && String(init?.method ?? "GET").toUpperCase() === "GET") {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/api/v1/admin/stops") && String(init?.method).toUpperCase() === "POST") {
        return new Response(
          JSON.stringify({
            id: "stop-1",
            name: "Yaba Market Suya Spot",
            icon: "🍢",
            category: "food",
            tip: "After 6pm",
            lat: 6.5,
            lng: 3.3,
            area: { id: 1, name: "Yaba" },
            region: { id: 1, name: "Mainland", icon: "🏙️", sort_order: 1 },
            is_partner: false,
            partner_perk: null,
            discovered_by_handle: null,
            status: "live",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`unexpected: ${url}`);
    });

    await expect(fetchAdminStops()).resolves.toEqual([]);
    const stop = await upsertStop({
      name: "Yaba Market Suya Spot",
      areaId: "yaba",
      category: "food",
      icon: "🍢",
      tip: "After 6pm",
      lat: 6.5,
      lng: 3.3,
      status: "live",
      isPartner: false,
      partnerPerk: null,
      checkInRadiusM: null,
      maxAccuracyM: null,
    });
    const post = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/v1/admin/stops") &&
        String((init as RequestInit | undefined)?.method).toUpperCase() === "POST",
    );
    const body = JSON.parse(String((post?.[1] as RequestInit).body));
    expect(body).toMatchObject({
      area_id: 1,
      name: "Yaba Market Suya Spot",
      category: "food",
    });
    expect(body).not.toHaveProperty("check_in_radius_m");
    expect(body).not.toHaveProperty("max_accuracy_m");
    expect(stop).toMatchObject({
      id: "stop-1",
      areaId: "yaba",
      status: "live",
      checkInRadiusM: null,
      maxAccuracyM: null,
    });
  });

  it("PATCHes GPS gates including null to reset, and maps them on list", async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/regions")) {
        return new Response(JSON.stringify(regionsBody), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/admin/stops/stop-1") && String(init?.method).toUpperCase() === "PATCH") {
        const sent = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            id: "stop-1",
            name: "Yaba Market Suya Spot",
            icon: "🍢",
            category: "food",
            tip: "After 6pm",
            lat: 6.5,
            lng: 3.3,
            area: { id: 1, name: "Yaba" },
            region: { id: 1, name: "Mainland", icon: "🏙️", sort_order: 1 },
            is_partner: false,
            partner_perk: null,
            discovered_by_handle: null,
            status: "live",
            check_in_radius_m: sent.check_in_radius_m,
            max_accuracy_m: sent.max_accuracy_m,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`unexpected: ${url}`);
    });

    const loosened = await upsertStop({
      id: "stop-1",
      name: "Yaba Market Suya Spot",
      areaId: "yaba",
      category: "food",
      icon: "🍢",
      tip: "After 6pm",
      lat: 6.5,
      lng: 3.3,
      status: "live",
      isPartner: false,
      partnerPerk: null,
      checkInRadiusM: 500,
      maxAccuracyM: 250,
    });
    expect(JSON.parse(String((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body))).toMatchObject({
      check_in_radius_m: 500,
      max_accuracy_m: 250,
    });
    expect(loosened).toMatchObject({ checkInRadiusM: 500, maxAccuracyM: 250 });

    const reset = await upsertStop({
      id: "stop-1",
      name: "Yaba Market Suya Spot",
      areaId: "yaba",
      category: "food",
      icon: "🍢",
      tip: "After 6pm",
      lat: 6.5,
      lng: 3.3,
      status: "live",
      isPartner: false,
      partnerPerk: null,
      checkInRadiusM: null,
      maxAccuracyM: null,
    });
    expect(JSON.parse(String((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body))).toMatchObject({
      check_in_radius_m: null,
      max_accuracy_m: null,
    });
    expect(reset).toMatchObject({ checkInRadiusM: null, maxAccuracyM: null });
  });

  it("lists quests, hides one, lists and approves check-ins", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "q1",
              title: "Beach day",
              category: "beach",
              visibility: "public",
              hidden: false,
              scheduled_at: null,
              creator_handle: "dev",
              player_count: 2,
              cap: null,
              created_at: "2026-10-15T00:00:00.000Z",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "q1",
            title: "Beach day",
            category: "beach",
            visibility: "public",
            hidden: true,
            scheduled_at: null,
            creator_handle: "dev",
            player_count: 2,
            cap: null,
            created_at: "2026-10-15T00:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "c1",
              quest_id: "q1",
              quest_title: "Beach day",
              stop_id: "s1",
              stop_name: "Landmark",
              user: { id: "u1", handle: "kemi", name: "Kemi" },
              distance_m: null,
              accuracy_m: null,
              created_at: "2026-10-15T00:00:00.000Z",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "c1",
            verified: true,
            xp_awarded: 20,
            quest_completed: false,
            completion_xp_awarded: 0,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
      );

    await expect(fetchAdminQuests()).resolves.toMatchObject([{ id: "q1", title: "Beach day" }]);
    await expect(setQuestHidden("q1", true)).resolves.toMatchObject({ id: "q1", hidden: true });
    await expect(fetchUnverifiedCheckIns()).resolves.toMatchObject([{ id: "c1", stopName: "Landmark" }]);
    await expect(approveCheckIn("c1")).resolves.toMatchObject({ id: "c1", verified: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/quests/q1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/admin/check-ins/c1/approve",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
