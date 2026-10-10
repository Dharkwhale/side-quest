import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import { mutateDb } from "../db";
import { SIX_STOPS, expectCode, questInput, setup } from "./helpers";

let api: ApiClient;

beforeEach(() => {
  api = setup();
});

describe("createQuest", () => {
  it("needs 2 to 6 stops", async () => {
    await expectCode(api.createQuest(questInput({ stops: SIX_STOPS.slice(0, 1) })), "VALIDATION");
    await expectCode(
      api.createQuest(
        questInput({ stops: [...SIX_STOPS, { stopId: "stop-tarkwa-bay", estTimeText: "" }] }),
      ),
      "VALIDATION",
    );
    await expect(api.createQuest(questInput({ stops: SIX_STOPS }))).resolves.toBeTruthy();
  });

  it("only accepts live stops", async () => {
    mutateDb((db) => {
      db.stops.find((s) => s.id === "stop-amala-shitta")!.status = "archived";
    });
    await expectCode(api.createQuest(questInput()), "VALIDATION");
    await expectCode(
      api.createQuest(
        questInput({ stops: [SIX_STOPS[0], { stopId: "stop-nowhere", estTimeText: "" }] }),
      ),
      "VALIDATION",
    );
  });

  it("needs a title of 1 to 40 characters", async () => {
    await expectCode(api.createQuest(questInput({ title: "  " })), "VALIDATION");
    await expectCode(api.createQuest(questInput({ title: "x".repeat(41) })), "VALIDATION");
    await expect(api.createQuest(questInput({ title: "x".repeat(40) }))).resolves.toBeTruthy();
  });

  it("sets the level to the stop count", async () => {
    expect((await api.createQuest(questInput())).level).toBe(2);
    expect((await api.createQuest(questInput({ stops: SIX_STOPS }))).level).toBe(6);
  });

  it("auto-joins the creator", async () => {
    const quest = await api.createQuest(questInput());
    expect(quest).toMatchObject({
      myStatus: "joined",
      playerCount: 1,
      isCreator: true,
      canEdit: true,
      creator: { handle: "you" },
    });
  });

  it("ignores protected fields in the body", async () => {
    const quest = await api.createQuest({
      ...questInput(),
      level: 99,
      creatorId: "u-wale",
      hidden: true,
    } as never);
    expect(quest.level).toBe(2);
    expect(quest.creator.handle).toBe("you");
    expect(quest.hidden).toBe(false);
  });

  it("rejects WhatsApp links that aren't chat.whatsapp.com invites", async () => {
    await expectCode(
      api.createQuest(questInput({ whatsappUrl: "javascript:alert(1)" })),
      "VALIDATION",
    );
    await expect(
      api.createQuest(questInput({ whatsappUrl: "https://chat.whatsapp.com/abc123" })),
    ).resolves.toBeTruthy();
  });

  it("rejects dates before today", async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    await expectCode(api.createQuest(questInput({ scheduledAt: yesterday })), "VALIDATION");
  });
});

describe("creator edit and delete", () => {
  it("lets the creator edit and delete while nobody else has joined", async () => {
    const quest = await api.createQuest(questInput());
    const updated = await api.updateQuest(quest.id, {
      title: "Renamed",
      stops: SIX_STOPS.slice(0, 3),
    });
    expect(updated.title).toBe("Renamed");
    expect(updated.level).toBe(3);
    await api.deleteQuest(quest.id);
    await expectCode(api.getQuest(quest.id), "NOT_FOUND");
  });

  it("blocks edit and delete once someone else joins", async () => {
    const quest = await api.createQuest(questInput());
    mutateDb((db) => {
      db.questPlayers.push({
        questId: quest.id,
        userId: "u-tolu",
        status: "waitlist",
        joinedAt: new Date().toISOString(),
        completedAt: null,
      });
    });
    expect((await api.getQuest(quest.id)).canEdit).toBe(false);
    await expectCode(api.updateQuest(quest.id, { title: "Nope" }), "CONFLICT");
    await expectCode(api.deleteQuest(quest.id), "CONFLICT");
  });

  it("forbids editing or deleting someone else's quest", async () => {
    await expectCode(api.updateQuest("q-food", { title: "Mine now" }), "FORBIDDEN");
    await expectCode(api.deleteQuest("q-food"), "FORBIDDEN");
  });
});

describe("getQuests", () => {
  it("lists soonest first and self-paced last", async () => {
    const quests = await api.getQuests();
    expect(quests.map((q) => q.id)).toEqual([
      "q-food",
      "q-art",
      "q-budget",
      "q-random",
      "q-date",
      "q-beach",
      "q-adv",
      "q-photo",
      "q-mine",
    ]);
  });

  it("filters by category", async () => {
    const quests = await api.getQuests({ category: "beach" });
    expect(quests.map((q) => q.id)).toEqual(["q-beach"]);
  });

  it("drops hidden quests and quests scheduled before today", async () => {
    mutateDb((db) => {
      db.quests.find((q) => q.id === "q-art")!.hidden = true;
      db.quests.find((q) => q.id === "q-beach")!.scheduledAt = new Date(
        Date.now() - 2 * 86_400_000,
      ).toISOString();
    });
    const ids = (await api.getQuests()).map((q) => q.id);
    expect(ids).not.toContain("q-art");
    expect(ids).not.toContain("q-beach");
  });
});
