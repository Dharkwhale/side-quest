import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "../../client";
import { CREATOR_COMPLETION_CAP, levelForXp } from "../adapter";
import { loadDb, mutateDb } from "../db";
import { questInput, setup } from "./helpers";

let api: ApiClient;

beforeEach(() => {
  api = setup();
});

describe("levelForXp", () => {
  it("follows 250 × n × (n − 1) / 2", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(249)).toBe(1);
    expect(levelForXp(250)).toBe(2);
    expect(levelForXp(749)).toBe(2);
    expect(levelForXp(750)).toBe(3);
    expect(levelForXp(5249)).toBe(6);
    expect(levelForXp(5250)).toBe(7);
  });
});

describe("getMe", () => {
  it("derives XP, QP and level from the ledger", async () => {
    const { user } = await api.getMe();
    expect(user).toMatchObject({ handle: "you", role: "player", xpTotal: 1280, qpTotal: 340, level: 3 });

    mutateDb((db) => {
      db.ledger.push({
        id: "p-test",
        userId: "u-you",
        kind: "xp",
        amount: 220,
        reason: "test",
        refType: "seed",
        refId: null,
        createdAt: new Date().toISOString(),
      });
    });
    expect((await api.getMe()).user).toMatchObject({ xpTotal: 1500, level: 4 });
  });

  it("lists created and joined quests and the player's suggestions", async () => {
    await api.joinQuest("q-food");
    await api.createSuggestion({
      name: "Kalakuta Café",
      areaId: "yaba",
      category: "food",
      reason: "Cold drinks and good music.",
      hasVisited: true,
    });
    const me = await api.getMe();
    // Past ones too: My quests sorts them into Past on the client.
    expect(me.createdQuests.map((q) => q.id)).toEqual(["q-mine", "q-squad", "q-jollof"]);
    expect(me.joinedQuests.map((q) => q.id)).toEqual(["q-food", "q-sunset"]);
    // Newest first, ahead of the two seeded ones.
    expect(me.suggestions.map((s) => s.name)).toEqual([
      "Kalakuta Café",
      "Tafawa Balewa Sq",
      "Bogobiri House",
    ]);
  });
});

describe("created quests", () => {
  it("list the newest first", async () => {
    // Relative to seed's "now", so wall-clock drift doesn't bury these under
    // the seeded createdAt values.
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const base = Date.now();
      vi.setSystemTime(new Date(base + 60_000));
      await api.createQuest(questInput({ title: "Older" }));
      vi.setSystemTime(new Date(base + 120_000));
      await api.createQuest(questInput({ title: "Newer" }));
      const { createdQuests } = await api.getMe();
      expect(createdQuests.map((q) => q.title)).toEqual([
        "Newer",
        "Older",
        "Mainland snack crawl",
        "Birthday beach squad",
        "Sunday jollof tour",
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("are not pinned to the top of Discover", async () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 10);
    const quest = await api.createQuest(questInput({ scheduledAt: soon.toISOString() }));
    const ids = (await api.getQuests()).map((q) => q.id);
    expect(ids[0]).toBe("q-food");
    expect(ids.indexOf(quest.id)).toBeGreaterThan(ids.indexOf("q-beach"));
  });
});

describe("creator completion QP", () => {
  it("stops paying after 10 completions of the same quest", async () => {
    mutateDb((db) => {
      for (let i = 0; i < CREATOR_COMPLETION_CAP; i += 1) {
        db.ledger.push({
          id: `p-cap-${i}`,
          userId: "u-damilola",
          kind: "qp",
          amount: 30,
          reason: "test",
          refType: "quest",
          refId: "q-photo",
          createdAt: new Date().toISOString(),
        });
      }
    });
    await api.joinQuest("q-photo");
    const stops = (await api.getQuest("q-photo")).stops.map((s) => s.stop.id);
    for (const stopId of stops) {
      await api.checkIn("q-photo", { stopId, lat: 6.45, lng: 3.39, accuracy: 10 });
    }
    const paid = loadDb().ledger.filter((e) => e.userId === "u-damilola" && e.kind === "qp");
    expect(paid).toHaveLength(CREATOR_COMPLETION_CAP);
  });
});
