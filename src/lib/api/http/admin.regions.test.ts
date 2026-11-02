import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteRegion,
  fetchAdminRegions,
  mapApiAdminRegion,
  upsertRegion,
} from "./admin";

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

describe("mapApiAdminRegion", () => {
  it("maps region list fields", () => {
    expect(
      mapApiAdminRegion({
        id: 1,
        name: "Mainland",
        icon: "🏙️",
        city: "Lagos",
        sort_order: 1,
        area_count: 6,
        stop_count: 12,
        locked: false,
        live_quests: [],
        can_delete: false,
      }),
    ).toEqual({
      id: 1,
      name: "Mainland",
      icon: "🏙️",
      city: "Lagos",
      sortOrder: 1,
      areaCount: 6,
      stopCount: 12,
      locked: false,
      liveQuests: [],
      canDelete: false,
    });
  });
});

describe("admin regions HTTP", () => {
  it("lists regions", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            id: 1,
            name: "Mainland",
            icon: "🏙️",
            city: "Lagos",
            sort_order: 1,
            area_count: 6,
            stop_count: 12,
            locked: false,
            live_quests: [],
            can_delete: false,
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    await expect(fetchAdminRegions()).resolves.toMatchObject([
      { id: 1, name: "Mainland", city: "Lagos", areaCount: 6 },
    ]);
  });

  it("creates a region via POST", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 7,
          name: "Ibadan South",
          icon: "🌴",
          city: "Ibadan",
          sort_order: 7,
          area_count: 0,
          stop_count: 0,
          locked: false,
          live_quests: [],
          can_delete: true,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const region = await upsertRegion({
      name: "Ibadan South",
      icon: "🌴",
      city: "Ibadan",
      sortOrder: 7,
    });
    expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({
      name: "Ibadan South",
      icon: "🌴",
      city: "Ibadan",
      sort_order: 7,
    });
    expect(region).toMatchObject({ id: 7, name: "Ibadan South", canDelete: true });
  });

  it("patches and deletes a region", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 7,
            name: "Ibadan South East",
            icon: "🌊",
            city: "Ibadan",
            sort_order: 8,
            area_count: 0,
            stop_count: 0,
            locked: false,
            live_quests: [],
            can_delete: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await upsertRegion({
      id: 7,
      name: "Ibadan South East",
      icon: "🌊",
      city: "Ibadan",
      sortOrder: 8,
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/v1/admin/regions/7");
    await deleteRegion(7);
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe("DELETE");
  });
});
