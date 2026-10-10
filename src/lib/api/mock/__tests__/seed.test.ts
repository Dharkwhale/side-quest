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
    // 27 quest stops plus Bogobiri House, from your approved suggestion.
    expect(db.stops).toHaveLength(28);
    expect(new Set(db.stops.map((s) => s.name)).size).toBe(28);
    expect(db.quests).toHaveLength(10);
    expect(db.suggestions).toHaveLength(7);
    expect(db.suggestions.filter((s) => s.status === "pending")).toHaveLength(4);
  });

  it("gives You an approved and a rejected suggestion, and Tunde a discovered stop", () => {
    const mine = db.suggestions.filter((s) => s.userId === "u-you");
    expect(mine.map((s) => [s.name, s.status, s.rejectReason])).toEqual([
      ["Bogobiri House", "approved", null],
      ["Tafawa Balewa Sq", "rejected", "Already a stop"],
    ]);

    const bogobiri = db.stops.find((s) => s.id === mine[0].stopId);
    expect(bogobiri).toMatchObject({ name: "Bogobiri House", status: "live", discoveredBy: "u-you" });
    expect(db.questStops.some((qs) => qs.stopId === bogobiri!.id)).toBe(false);

    const shrine = db.stops.find((s) => s.name === "New Afrika Shrine");
    expect(shrine?.discoveredBy).toBe("u-tunde");
    expect(
      db.suggestions.find((s) => s.userId === "u-tunde" && s.status === "approved")?.stopId,
    ).toBe(shrine?.id);
    expect(db.stops.filter((s) => s.discoveredBy).map((s) => s.name).sort()).toEqual([
      "Bogobiri House",
      "New Afrika Shrine",
    ]);
  });

  it("pays each approval as a 50 QP ledger row, keeping your 340 QP", () => {
    const qp = (userId: string) =>
      db.ledger
        .filter((e) => e.userId === userId && e.kind === "qp")
        .reduce((sum, e) => sum + e.amount, 0);
    expect(qp("u-you")).toBe(340);
    expect(qp("u-tunde")).toBe(50);
    expect(
      db.ledger.filter((e) => e.refType === "suggestion").map((e) => [e.userId, e.refId]),
    ).toEqual([
      ["u-tunde", "s-shrine"],
      ["u-you", "s-bogobiri"],
    ]);
  });

  it("matches the prototype player counts, creator included, with Date night full", () => {
    const counts = Object.fromEntries(db.quests.map((q) => [q.id, playerCount(db, q.id)]));
    expect(counts).toEqual({
      "q-food": 3,
      "q-art": 9,
      "q-beach": 5,
      "q-adv": 4,
      "q-photo": 14,
      "q-budget": 6,
      "q-date": 4,
      "q-random": 11,
      "q-mine": 1,
      "q-squad": 1,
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
    expect(byId["q-mine"].scheduledAt).toBeNull();

    const day = 86_400_000;
    for (const quest of db.quests) {
      if (quest.scheduledAt === null || quest.id === "q-food") continue;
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

  it("fills Date night to its cap, so the waitlist is testable", () => {
    const date = db.quests.find((q) => q.id === "q-date")!;
    expect(date.cap).toBe(4);
    expect(playerCount(db, "q-date")).toBe(4);
  });

  it("marks Tejuosho Market and Nike Art Gallery as partner stops with a perk", () => {
    const partners = db.stops
      .filter((s) => s.isPartner)
      .map((s) => [s.name, s.partnerPerk]);
    expect(partners).toEqual([
      ["Tejuosho Market", "Free zobo with any meal"],
      ["Nike Art Gallery", "10% off prints"],
    ]);
    expect(db.stops.filter((s) => !s.isPartner).every((s) => s.partnerPerk === null)).toBe(true);
  });

  it("gives You a self-paced public quest and a scheduled invite-only one, nobody else on either", () => {
    const mine = db.quests.filter((q) => q.creatorId === "u-you");
    expect(mine.map((q) => [q.id, q.visibility])).toEqual([
      ["q-mine", "public"],
      ["q-squad", "invite_only"],
    ]);
    expect(mine[0]).toMatchObject({ scheduledAt: null, cap: null, whatsappUrl: null });
    expect(mine[1]).toMatchObject({ cap: 8, whatsappUrl: null });
    expect(mine[1].scheduledAt).not.toBeNull();
    for (const quest of mine) {
      expect(db.questStops.filter((qs) => qs.questId === quest.id)).toHaveLength(3);
      expect(db.questPlayers.filter((p) => p.questId === quest.id).map((p) => p.userId)).toEqual([
        "u-you",
      ]);
    }
  });

  it("maps each quest's old budget text to the closest budget band", () => {
    expect(Object.fromEntries(db.quests.map((q) => [q.id, q.budget]))).toEqual({
      "q-food": "15k_30k",
      "q-art": "5k_15k",
      "q-beach": "15k_30k",
      "q-adv": "15k_30k",
      "q-photo": "5k_15k",
      "q-budget": "under_5k",
      "q-date": "over_30k",
      "q-random": "5k_15k",
      "q-mine": "5k_15k",
      "q-squad": "15k_30k",
    });
  });

  it("makes every other quest public", () => {
    expect(db.quests.filter((q) => q.visibility === "invite_only").map((q) => q.id)).toEqual([
      "q-squad",
    ]);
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
    expect(loadDb().quests).toHaveLength(10);
  });

  it("drops old copies, so a changed seed reaches every browser", () => {
    localStorage.setItem("sq-mockdb-v1", "{}");
    localStorage.setItem("sq-mockdb-v2", "{}");
    localStorage.setItem("sq-mockdb-v3", "{}");
    loadDb();
    expect(localStorage.getItem("sq-mockdb-v1")).toBeNull();
    expect(localStorage.getItem("sq-mockdb-v2")).toBeNull();
    expect(localStorage.getItem("sq-mockdb-v3")).toBeNull();
    expect(MOCK_DB_KEY).toBe("sq-mockdb-v4");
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
