import { describe, expect, it } from "vitest";
import { mapApiRegion, mapApiStop, mapApiStopDetail, regionIdFromName } from "./mapStop";

describe("regionIdFromName", () => {
  it("maps known region names onto token ids", () => {
    expect(regionIdFromName("Mainland")).toBe("main");
    expect(regionIdFromName("Lagos Island")).toBe("island");
    expect(regionIdFromName("Ikoyi, VI and the harbour")).toBe("ikoyi");
    expect(regionIdFromName("Lekki and beyond")).toBe("lekki");
    expect(regionIdFromName("Ibadan North")).toBe("ibadan-north");
    expect(regionIdFromName("Old Ibadan")).toBe("old-ibadan");
    expect(regionIdFromName("Ibadan")).toBe("ibadan-north");
  });

  it("slugifies unknown admin-created region names", () => {
    expect(regionIdFromName("Ogun")).toBe("ogun");
  });
});

describe("mapApiRegion", () => {
  it("slugifies area names and keeps sort order", () => {
    const group = mapApiRegion({
      id: 1,
      name: "Mainland",
      icon: "🏙️",
      sort_order: 1,
      city: "Lagos",
      areas: [
        { id: 1, name: "Yaba" },
        { id: 6, name: "Ebute Metta" },
      ],
    });
    expect(group).toEqual({
      id: "main",
      name: "Mainland",
      icon: "🏙️",
      sortOrder: 1,
      apiId: 1,
      areas: [
        { id: "yaba", name: "Yaba", apiId: 1 },
        { id: "ebute-metta", name: "Ebute Metta", apiId: 6 },
      ],
    });
  });
});

describe("mapApiStop", () => {
  it("flattens nested area/region into StopView", () => {
    const view = mapApiStop({
      id: "5aca533f-816a-4158-92b8-f399e78bf96d",
      name: "Yaba Market Suya Spot",
      icon: "🍢",
      category: "food",
      tip: "Go after 6pm when the grills are on.",
      lat: 6.5095,
      lng: 3.3711,
      area: { id: 1, name: "Yaba" },
      region: { id: 1, name: "Mainland", icon: "🏙️", sort_order: 1 },
      is_partner: false,
      partner_perk: null,
      discovered_by_handle: null,
    });
    expect(view).toMatchObject({
      id: "5aca533f-816a-4158-92b8-f399e78bf96d",
      name: "Yaba Market Suya Spot",
      areaId: "yaba",
      areaName: "Yaba",
      regionId: "main",
      category: "food",
      isPartner: false,
      discoveredByHandle: null,
      status: "live",
    });
  });
});

describe("mapApiStopDetail", () => {
  it("includes public quest refs", () => {
    const detail = mapApiStopDetail({
      id: "stop-1",
      name: "Nike Art Gallery",
      icon: "🎨",
      category: "art",
      tip: "Five floors.",
      lat: 6.43,
      lng: 3.47,
      area: { id: 13, name: "Tarkwa Bay" },
      region: {
        id: 3,
        name: "Ikoyi, VI and the harbour",
        icon: "⛵",
        sort_order: 3,
      },
      is_partner: true,
      partner_perk: "10% off",
      discovered_by_handle: "tolu",
      status: "live",
      quests: [
        {
          id: "q-1",
          title: "Yaba to Lekki food + art",
          category: "food",
        },
      ],
    });
    expect(detail.regionId).toBe("ikoyi");
    expect(detail.isPartner).toBe(true);
    expect(detail.discoveredByHandle).toBe("tolu");
    expect(detail.quests).toEqual([
      { id: "q-1", title: "Yaba to Lekki food + art", category: "food" },
    ]);
  });
});
