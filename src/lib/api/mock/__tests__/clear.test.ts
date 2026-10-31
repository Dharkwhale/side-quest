import { describe, expect, it } from "vitest";
import { clearMockQuests, resetMockDb } from "../db";
import { setup } from "./helpers";

describe("clearMockQuests", () => {
  it("empties the feed and My quests but keeps stops and points", async () => {
    const api = setup();
    await api.joinQuest("q-food");
    clearMockQuests();

    expect(await api.getQuests()).toEqual([]);
    expect(await api.getQuests({ category: "beach" })).toEqual([]);
    const me = await api.getMe();
    expect(me.joinedQuests).toEqual([]);
    expect(me.createdQuests).toEqual([]);
    expect(me.user.xpTotal).toBe(1280);
    expect((await api.getStops()).length).toBeGreaterThan(0);
  });

  it("is undone by resetMockDb", async () => {
    const api = setup();
    clearMockQuests();
    resetMockDb();
    expect(await api.getQuests()).toHaveLength(11);
  });
});
