import { beforeEach, describe, expect, it } from "vitest";
import { createMockAdapter } from "../adapter";
import { setRole } from "./helpers";
import { resetMockDb } from "../db";

beforeEach(() => {
  resetMockDb();
  setRole("admin");
});

describe("admin areas (mock)", () => {
  it("lists every seeded area", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const areas = await api.getAdminAreas();
    expect(areas.length).toBeGreaterThan(20);
    expect(areas.find((a) => a.name === "Yaba")).toMatchObject({
      regionId: "main",
      city: "Lagos",
    });
    expect(areas.find((a) => a.name === "Bodija")).toMatchObject({
      regionId: "ibadan-north",
      city: "Ibadan",
    });
  });

  it("creates and patches an area", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const created = await api.upsertArea({
      name: "Jibowu",
      regionApiId: 1,
      sortOrder: 3,
    });
    expect(created).toMatchObject({
      name: "Jibowu",
      regionApiId: 1,
      regionId: "main",
      sortOrder: 3,
    });

    const updated = await api.upsertArea({
      id: created.id,
      name: "Jibowu Junction",
      regionApiId: 2,
      sortOrder: 1,
    });
    expect(updated).toMatchObject({
      id: created.id,
      name: "Jibowu Junction",
      regionId: "island",
      sortOrder: 1,
    });

    const regions = await api.getRegions();
    expect(regions.find((r) => r.id === "island")?.areas.some((a) => a.name === "Jibowu Junction")).toBe(
      true,
    );
  });

  it("rejects a duplicate name in the same region", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    await expect(
      api.upsertArea({ name: "Yaba", regionApiId: 1, sortOrder: 0 }),
    ).rejects.toMatchObject({ code: "DUPLICATE" });
  });
});
