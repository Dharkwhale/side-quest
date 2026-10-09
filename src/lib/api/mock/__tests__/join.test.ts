import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import { mutateDb } from "../db";
import { expectCode, questInput, setup } from "./helpers";

let api: ApiClient;

beforeEach(() => {
  api = setup();
});

describe("joinQuest", () => {
  it("joins a quest with space", async () => {
    const quest = await api.joinQuest("q-food");
    expect(quest.myStatus).toBe("joined");
    expect(quest.playerCount).toBe(4);
  });

  it("is idempotent", async () => {
    await api.joinQuest("q-food");
    expect((await api.joinQuest("q-food")).playerCount).toBe(4);
  });

  it("throws QUEST_FULL when full, unless the player accepts the waitlist", async () => {
    mutateDb((db) => {
      db.quests.find((q) => q.id === "q-date")!.cap = 2;
    });
    await expectCode(api.joinQuest("q-date"), "QUEST_FULL");

    const quest = await api.joinQuest("q-date", { waitlist: true });
    expect(quest.myStatus).toBe("waitlist");
    expect(quest.playerCount).toBe(2);
  });

  it("never fills a self-paced quest with no cap", async () => {
    expect((await api.joinQuest("q-photo")).myStatus).toBe("joined");
  });
});

describe("leaveQuest", () => {
  it("leaves and can rejoin", async () => {
    await api.joinQuest("q-food");
    const left = await api.leaveQuest("q-food");
    expect(left.myStatus).toBe("none");
    expect(left.playerCount).toBe(3);
    expect((await api.joinQuest("q-food")).myStatus).toBe("joined");
  });

  it("doesn't let the creator leave their own quest", async () => {
    const quest = await api.createQuest(questInput());
    await expectCode(api.leaveQuest(quest.id), "CONFLICT");
  });
});
