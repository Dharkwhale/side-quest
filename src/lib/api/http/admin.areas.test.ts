import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteArea,
  fetchAdminAreas,
  mapApiAdminArea,
  upsertArea,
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

describe("mapApiAdminArea", () => {
  it("maps nested region and lock flags", () => {
    expect(
      mapApiAdminArea({
        id: 28,
        name: "Jibowu",
        region_id: 1,
        sort_order: 3,
        region: { id: 1, name: "Mainland", city: "Lagos", icon: "🏙️", sort_order: 1 },
        stop_count: 0,
        locked: false,
        live_quests: [],
        can_delete: true,
      }),
    ).toEqual({
      id: 28,
      name: "Jibowu",
      sortOrder: 3,
      regionApiId: 1,
      regionId: "main",
      regionName: "Mainland",
      regionIcon: "🏙️",
      city: "Lagos",
      stopCount: 0,
      locked: false,
      liveQuests: [],
      canDelete: true,
    });
  });

  it("maps Ibadan region names", () => {
    expect(
      mapApiAdminArea({
        id: 30,
        name: "Bodija",
        region_id: 5,
        sort_order: 1,
        region: { id: 5, name: "Ibadan North", city: "Ibadan" },
      }).regionId,
    ).toBe("ibadan-north");
  });
});

describe("admin areas HTTP", () => {
  it("lists areas", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            id: 1,
            name: "Yaba",
            region_id: 1,
            sort_order: 1,
            region: { id: 1, name: "Mainland", city: "Lagos", icon: "🏙️" },
            stop_count: 4,
            locked: true,
            live_quests: [{ id: "q1", title: "Thrift and markets" }],
            can_delete: false,
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const areas = await fetchAdminAreas();
    expect(areas[0]).toMatchObject({
      name: "Yaba",
      stopCount: 4,
      locked: true,
      canDelete: false,
      liveQuests: [{ id: "q1", title: "Thrift and markets" }],
    });
  });

  it("creates an area via POST", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 28,
          name: "Jibowu",
          region_id: 1,
          sort_order: 3,
          region: { id: 1, name: "Mainland", city: "Lagos", icon: "🏙️" },
          stop_count: 0,
          locked: false,
          live_quests: [],
          can_delete: true,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const area = await upsertArea({ name: "Jibowu", regionApiId: 1, sortOrder: 3 });
    expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({
      name: "Jibowu",
      region_id: 1,
      sort_order: 3,
    });
    expect(area).toMatchObject({ id: 28, name: "Jibowu", canDelete: true });
  });

  it("updates an area via PATCH", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 28,
          name: "Jibowu Junction",
          region_id: 2,
          sort_order: 1,
          region: { id: 2, name: "Lagos Island", city: "Lagos", icon: "🏛️" },
          stop_count: 0,
          locked: false,
          live_quests: [],
          can_delete: true,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const area = await upsertArea({
      id: 28,
      name: "Jibowu Junction",
      regionApiId: 2,
      sortOrder: 1,
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/v1/admin/areas/28");
    expect(area.regionId).toBe("island");
  });

  it("deletes an area", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deleteArea(28);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/v1/admin/areas/28");
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe("DELETE");
  });
});
