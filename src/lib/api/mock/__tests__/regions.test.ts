import { beforeEach, describe, expect, it } from "vitest";
import { createMockAdapter } from "../adapter";
import { setRole } from "./helpers";
import { resetMockDb } from "../db";

beforeEach(() => {
  resetMockDb();
  setRole("admin");
});

describe("admin regions (mock)", () => {
  it("lists seeded regions with counts", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const regions = await api.getAdminRegions();
    const mainland = regions.find((r) => r.name === "Mainland");
    expect(mainland).toMatchObject({
      city: "Lagos",
      canDelete: false,
    });
    expect(mainland!.areaCount).toBeGreaterThan(0);
    expect(mainland!.stopCount).toBeGreaterThan(0);
  });

  it("creates, patches and deletes an empty region", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const created = await api.upsertRegion({
      name: "Ibadan South",
      icon: "🌴",
      city: "Ibadan",
      sortOrder: 7,
    });
    expect(created).toMatchObject({
      name: "Ibadan South",
      city: "Ibadan",
      canDelete: true,
      areaCount: 0,
    });

    const updated = await api.upsertRegion({
      id: created.id,
      name: "Ibadan South East",
      icon: "🌊",
      city: "Ibadan",
      sortOrder: 8,
    });
    expect(updated).toMatchObject({ name: "Ibadan South East", icon: "🌊" });

    await api.deleteRegion(created.id);
    expect((await api.getAdminRegions()).some((r) => r.id === created.id)).toBe(false);
  });

  it("refuses to delete a region that still has stops", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const mainland = (await api.getAdminRegions()).find((r) => r.name === "Mainland")!;
    await expect(api.deleteRegion(mainland.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
