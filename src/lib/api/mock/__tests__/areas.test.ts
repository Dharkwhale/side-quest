import { beforeEach, describe, expect, it } from "vitest";
import { createMockAdapter } from "../adapter";
import { setRole } from "./helpers";
import { resetMockDb } from "../db";

beforeEach(() => {
  resetMockDb();
  setRole("admin");
});

describe("admin areas (mock)", () => {
  it("lists every seeded area with lock flags", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const areas = await api.getAdminAreas();
    expect(areas.length).toBeGreaterThan(20);
    const yaba = areas.find((a) => a.name === "Yaba");
    expect(yaba).toMatchObject({
      regionId: "main",
      city: "Lagos",
      canDelete: false,
    });
    expect(yaba!.stopCount).toBeGreaterThan(0);
  });

  it("creates, patches and deletes an empty area", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const created = await api.upsertArea({
      name: "Jibowu",
      regionApiId: 1,
      sortOrder: 3,
    });
    expect(created).toMatchObject({
      name: "Jibowu",
      regionApiId: 1,
      canDelete: true,
      locked: false,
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
    });

    await api.deleteArea(created.id);
    expect((await api.getAdminAreas()).some((a) => a.id === created.id)).toBe(false);
  });

  it("rejects a duplicate name globally", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    await expect(
      api.upsertArea({ name: "Yaba", regionApiId: 2, sortOrder: 1 }),
    ).rejects.toMatchObject({ code: "DUPLICATE" });
  });

  it("refuses to delete an area that still has stops", async () => {
    const api = createMockAdapter({ latency: () => 0 });
    const yaba = (await api.getAdminAreas()).find((a) => a.name === "Yaba")!;
    await expect(api.deleteArea(yaba.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
