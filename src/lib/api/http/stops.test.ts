import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRegions, fetchStop, fetchStops } from "./stops";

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

describe("fetchRegions", () => {
  it("GETs /api/v1/regions and maps the body", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 1,
            name: "Mainland",
            icon: "🏙️",
            sort_order: 1,
            city: "Lagos",
            areas: [{ id: 1, name: "Yaba" }],
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const regions = await fetchRegions();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/regions",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(regions[0]?.id).toBe("main");
    expect(regions[0]?.apiId).toBe(1);
    expect(regions[0]?.areas[0]).toEqual({ id: "yaba", name: "Yaba", apiId: 1 });
  });
});

describe("fetchStops", () => {
  it("GETs /api/v1/stops", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(fetchStops()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/stops",
      expect.objectContaining({ credentials: "include" }),
    );
  });
});

describe("fetchStop", () => {
  it("GETs /api/v1/stops/:id", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "abc",
          name: "Tarkwa Bay",
          icon: "🏖️",
          category: "beach",
          tip: "",
          lat: 6.4,
          lng: 3.4,
          area: { id: 7, name: "Lagos Island" },
          region: { id: 2, name: "Lagos Island", icon: "🏛️", sort_order: 2 },
          is_partner: false,
          partner_perk: null,
          discovered_by_handle: null,
          status: "live",
          quests: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const stop = await fetchStop("abc");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/stops/abc",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(stop.regionId).toBe("island");
    expect(stop.quests).toEqual([]);
  });
});
