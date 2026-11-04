import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import { loadDb, mutateDb } from "../db";
import { setup } from "./helpers";

let api: ApiClient;

beforeEach(() => {
  api = setup();
});

describe("privacy", () => {
  it("returns the WhatsApp link only to joined players", async () => {
    expect((await api.getQuest("q-food")).whatsappUrl).toBeNull();
    const joined = await api.joinQuest("q-food");
    expect(joined.whatsappUrl).toBe("https://chat.whatsapp.com/side-quest-demo");
    expect((await api.leaveQuest("q-food")).whatsappUrl).toBeNull();
  });

  it("keeps the WhatsApp link from waitlisted players", async () => {
    const quest = await api.getQuest("q-food");
    expect(quest.cap).toBe(6);
    // Fill the quest so the next join lands on the waitlist.
    mutateDb((db) => {
      const spare = db.users.filter(
        (u) =>
          u.id !== "u-you" &&
          !db.questPlayers.some((p) => p.questId === "q-food" && p.userId === u.id),
      );
      db.questPlayers.push(
        ...spare.slice(0, 3).map((u) => ({
          questId: "q-food",
          userId: u.id,
          status: "joined" as const,
          joinedAt: new Date().toISOString(),
          startedAt: null,
          completedAt: null,
        })),
      );
    });
    const waitlisted = await api.joinQuest("q-food", { waitlist: true });
    expect(waitlisted.myStatus).toBe("waitlist");
    expect(waitlisted.whatsappUrl).toBeNull();
  });

  it("never puts the WhatsApp link in the feed", async () => {
    await api.joinQuest("q-food");
    for (const quest of await api.getQuests()) {
      expect(quest).not.toHaveProperty("whatsappUrl");
      expect(quest).not.toHaveProperty("creatorId");
    }
  });

  it("shows players as avatar and first name only", async () => {
    const quest = await api.getQuest("q-date");
    expect(quest.players).toHaveLength(4);
    for (const player of quest.players) {
      expect(Object.keys(player).sort()).toEqual(["avatarEmoji", "firstName", "startedAt"]);
    }
    expect(quest.players[0].firstName).toBe("Kemi");
  });

  it("stores distance, accuracy and verified, never coordinates", async () => {
    await api.joinQuest("q-photo");
    await api.checkIn("q-photo", {
      stopId: "stop-jaekel-house",
      lat: 6.4901,
      lng: 3.3802,
      accuracy: 15,
      ...({ extra: "ignored" } as object),
    });
    const [stored] = loadDb().checkIns;
    expect(stored).toMatchObject({ distanceM: 42, accuracyM: 15, verified: true });
    expect(stored).not.toHaveProperty("lat");
    expect(stored).not.toHaveProperty("lng");
    expect(JSON.stringify(stored)).not.toContain("6.4901");
  });
});
