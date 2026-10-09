import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_DB_KEY, loadDb, mutateDb, resetMockDb } from "../db";
import { buildSeed } from "../seed";

const playerCount = (db: ReturnType<typeof buildSeed>, questId: string) =>
  db.questPlayers.filter((p) => p.questId === questId && p.status === "joined").length;

describe("seed", () => {
  const now = new Date(2026, 9, 9, 20, 0);
  const db = buildSeed(now);

  it("converts the prototype data", () => {
    expect(db.regions.map((r) => r.id)).toEqual(["main", "island", "ikoyi", "lekki"]);
    expect(db.areas).toHaveLength(25);
    expect(db.stops).toHaveLength(27);
    expect(new Set(db.stops.map((s) => s.name)).size).toBe(27);
    expect(db.quests).toHaveLength(8);
    expect(db.suggestions).toHaveLength(4);
    expect(db.suggestions.every((s) => s.status === "pending")).toBe(true);
  });

  it("matches the prototype player counts, creator included", () => {
    const counts = Object.fromEntries(db.quests.map((q) => [q.id, playerCount(db, q.id)]));
    expect(counts).toEqual({
      "q-food": 3,
      "q-art": 9,
      "q-beach": 5,
      "q-adv": 4,
      "q-photo": 14,
      "q-budget": 6,
      "q-date": 2,
      "q-random": 11,
    });
    for (const quest of db.quests) {
      expect(
        db.questPlayers.some((p) => p.questId === quest.id && p.userId === quest.creatorId),
      ).toBe(true);
    }
  });

  it("dates quests relative to the moment of seeding", () => {
    const byId = Object.fromEntries(db.quests.map((q) => [q.id, q]));
    const food = new Date(byId["q-food"].scheduledAt!);
    expect(food.toDateString()).toBe(now.toDateString());
    expect([food.getHours(), food.getMinutes()]).toEqual([10, 0]);
    expect(byId["q-photo"].scheduledAt).toBeNull();

    const day = 86_400_000;
    for (const quest of db.quests) {
      if (quest.id === "q-food" || quest.id === "q-photo") continue;
      const days = (Date.parse(quest.scheduledAt!) - now.getTime()) / day;
      expect(days).toBeGreaterThan(1);
      expect(days).toBeLessThanOrEqual(14);
    }
  });

  it("keeps per-quest tips for shared stops", () => {
    const freedomInBudget = db.questStops.find(
      (qs) => qs.questId === "q-budget" && qs.stopId === "stop-freedom-park",
    );
    expect(freedomInBudget?.tip).toBe("Sit by the amphitheatre and people-watch until evening.");
    const freedomInArt = db.questStops.find(
      (qs) => qs.questId === "q-art" && qs.stopId === "stop-freedom-park",
    );
    expect(freedomInArt?.tip).toBeNull();
  });

  it("gives only the food run and island hopping a WhatsApp link", () => {
    const withLink = db.quests.filter((q) => q.whatsappUrl).map((q) => q.id);
    expect(withLink).toEqual(["q-food", "q-beach"]);
  });
});

describe("mock db", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it("seeds localStorage on first load", () => {
    expect(localStorage.getItem(MOCK_DB_KEY)).toBeNull();
    loadDb();
    expect(localStorage.getItem(MOCK_DB_KEY)).not.toBeNull();
  });

  it("reseeds when the stored JSON is corrupt", () => {
    localStorage.setItem(MOCK_DB_KEY, "{not json");
    expect(loadDb().quests).toHaveLength(8);
  });

  it("saves after a mutation and discards a failed one", () => {
    mutateDb((db) => {
      db.quests[0].title = "Changed";
    });
    expect(loadDb().quests[0].title).toBe("Changed");

    expect(() =>
      mutateDb((db) => {
        db.quests[0].title = "Half done";
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(loadDb().quests[0].title).toBe("Changed");
  });

  it("resetMockDb reseeds with fresh dates", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 1, 9, 0));
    resetMockDb();
    const first = loadDb().quests.find((q) => q.id === "q-food")!.scheduledAt;

    vi.setSystemTime(new Date(2026, 5, 1, 9, 0));
    resetMockDb();
    const second = loadDb().quests.find((q) => q.id === "q-food")!.scheduledAt;

    expect(new Date(first!).toDateString()).toBe(new Date(2026, 0, 1).toDateString());
    expect(new Date(second!).toDateString()).toBe(new Date(2026, 5, 1).toDateString());
  });
});
