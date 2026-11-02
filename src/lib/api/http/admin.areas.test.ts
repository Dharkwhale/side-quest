import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAdminAreas, mapApiAdminArea, upsertArea } from "./admin";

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
  it("maps nested region onto AdminAreaView", () => {
    expect(
      mapApiAdminArea({
        id: 28,
        name: "Jibowu",
        region_id: 1,
        sort_order: 3,
        region: { id: 1, name: "Mainland", city: "Lagos" },
      }),
    ).toEqual({
      id: 28,
      name: "Jibowu",
      sortOrder: 3,
      regionApiId: 1,
      regionId: "main",
      regionName: "Mainland",
      city: "Lagos",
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
            sort_order: 0,
            region: { id: 1, name: "Mainland", city: "Lagos" },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    await expect(fetchAdminAreas()).resolves.toEqual([
      {
        id: 1,
        name: "Yaba",
        sortOrder: 0,
        regionApiId: 1,
        regionId: "main",
        regionName: "Mainland",
        city: "Lagos",
      },
    ]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/v1/admin/areas");
  });

  it("creates an area via POST", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 28,
          name: "Jibowu",
          region_id: 1,
          sort_order: 3,
          region: { id: 1, name: "Mainland", city: "Lagos" },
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
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/api\/v1\/admin\/areas$/);
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe("POST");
    expect(area).toMatchObject({ id: 28, name: "Jibowu", regionId: "main" });
  });

  it("updates an area via PATCH", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 28,
          name: "Jibowu Junction",
          region_id: 2,
          sort_order: 1,
          region: { id: 2, name: "Lagos Island", city: "Lagos" },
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
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe("PATCH");
    expect(JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))).toEqual({
      name: "Jibowu Junction",
      region_id: 2,
      sort_order: 1,
    });
    expect(area).toMatchObject({
      id: 28,
      name: "Jibowu Junction",
      regionId: "island",
      city: "Lagos",
    });
  });
});
