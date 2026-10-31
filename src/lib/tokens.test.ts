import { describe, expect, it } from "vitest";
import { APP_NAME, CATEGORIES, DECORATIONS, REGIONS, areaId, areaName } from "./tokens";

describe("tokens", () => {
  it("defines the eight PRD categories, each with decorations", () => {
    const categories = Object.keys(CATEGORIES);
    expect(categories).toHaveLength(8);
    expect(Object.keys(DECORATIONS).sort()).toEqual([...categories].sort());
  });

  it("lists Lagos then Ibadan regions in quest-map order", () => {
    expect(REGIONS.map((r) => r.id)).toEqual([
      "main",
      "island",
      "ikoyi",
      "lekki",
      "ibadan-north",
      "old-ibadan",
    ]);
  });

  it("slugs area names into ids", () => {
    expect(areaId("Ebute Metta")).toBe("ebute-metta");
    expect(areaId("Lekki-Epe Expressway")).toBe("lekki-epe-expressway");
  });

  it("names an area from its id", () => {
    expect(areaName("ebute-metta")).toBe("Ebute Metta");
    expect(areaName("lekki-epe-expressway")).toBe("Lekki-Epe Expressway");
    expect(areaName("atlantis")).toBe("");
  });

  it("has an app name", () => {
    expect(APP_NAME).toBeTruthy();
  });
});
