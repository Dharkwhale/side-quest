import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import { loadDb, mutateDb } from "../db";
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

describe("quest budget", () => {
  it("stores a budget band and rejects anything else", async () => {
    const quest = await api.createQuest(questInput({ budget: "over_30k" }));
    expect(quest.budget).toBe("over_30k");
    await expectCode(api.createQuest(questInput({ budget: "₦5k" as never })), "VALIDATION");
    await expectCode(api.updateQuest(quest.id, { budget: "cheap" as never }), "VALIDATION");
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
        startedAt: null,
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
      "q-ibadan-food",
      "q-budget",
      "q-random",
      "q-date",
      "q-beach",
      "q-adv",
      "q-photo",
      "q-mine",
      "q-sunset",
    ]);
  });

  it("filters by category", async () => {
    const quests = await api.getQuests({ category: "beach" });
    // Not q-squad: it's invite only. q-jollof has ended, so it's off Discover too.
    expect(quests.map((q) => q.id)).toEqual(["q-beach", "q-sunset"]);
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

describe("invite-only quests", () => {
  /** Makes Tolu's art day invite-only, so You can try it as an outsider. */
  function inviteOnly(id = "q-art") {
    mutateDb((db) => {
      db.quests.find((q) => q.id === id)!.visibility = "invite_only";
    });
  }

  it("never list on Discover, with or without a category filter", async () => {
    inviteOnly();
    expect((await api.getQuests()).map((q) => q.id)).not.toContain("q-art");
    expect(await api.getQuests({ category: "art" })).toEqual([]);
    // The seeded one by You stays off too.
    expect((await api.getQuests()).map((q) => q.id)).not.toContain("q-squad");
  });

  it("never list on a stop's quests", async () => {
    inviteOnly();
    const stop = await api.getStop("stop-nike-art-gallery");
    expect(stop.quests.map((q) => q.id)).not.toContain("q-art");
  });

  it("open by id and join normally", async () => {
    inviteOnly();
    const quest = await api.getQuest("q-art");
    expect(quest).toMatchObject({ id: "q-art", visibility: "invite_only", myStatus: "none" });
    const joined = await api.joinQuest("q-art");
    expect(joined).toMatchObject({ myStatus: "joined", playerCount: 10 });
  });

  it("stay in My quests for their creator", async () => {
    const me = await api.getMe();
    expect(me.createdQuests.map((q) => [q.id, q.visibility])).toContainEqual([
      "q-squad",
      "invite_only",
    ]);
  });

  it("are created from the body, and Edit can make them public", async () => {
    const quest = await api.createQuest(questInput({ visibility: "invite_only" }));
    expect(quest.visibility).toBe("invite_only");
    expect((await api.getQuests()).map((q) => q.id)).not.toContain(quest.id);

    await api.updateQuest(quest.id, { visibility: "public" });
    expect((await api.getQuests()).map((q) => q.id)).toContain(quest.id);
  });

  it("rejects an unknown visibility", async () => {
    await expectCode(
      api.createQuest(questInput({ visibility: "secret" as never })),
      "VALIDATION",
    );
  });
});

describe("startQuest", () => {
  it("records startedAt for a joined player and is idempotent", async () => {
    await api.joinQuest("q-food");
    expect((await api.getQuest("q-food")).myStartedAt).toBeNull();

    const started = await api.startQuest("q-food");
    expect(started.myStartedAt).not.toBeNull();
    expect(started.players.some((p) => p.firstName === "You" && p.startedAt)).toBe(true);

    const again = await api.startQuest("q-food");
    expect(again.myStartedAt).toBe(started.myStartedAt);
  });

  it("refuses guests who have not joined", async () => {
    await expectCode(api.startQuest("q-food"), "FORBIDDEN");
  });
});

describe("copies (basedOnQuestId)", () => {
  const snapshot = (id: string) => {
    const db = loadDb();
    return structuredClone({
      quest: db.quests.find((q) => q.id === id),
      stops: db.questStops.filter((qs) => qs.questId === id),
      players: db.questPlayers.filter((p) => p.questId === id),
      checkIns: db.checkIns.filter((c) => c.questId === id),
    });
  };

  it("records the origin and leaves the original unchanged", async () => {
    const before = snapshot("q-food");
    const ledger = loadDb().ledger.length;
    const copy = await api.createQuest(questInput({ basedOnQuestId: "q-food" }));

    expect(copy.basedOnQuestId).toBe("q-food");
    expect(copy.id).not.toBe("q-food");
    expect(snapshot("q-food")).toEqual(before);
    // No points for copying, to anyone.
    expect(loadDb().ledger).toHaveLength(ledger);
  });

  it("is null for an original, and for an origin that doesn't exist", async () => {
    expect((await api.getQuest("q-food")).basedOnQuestId).toBeNull();
    const copy = await api.createQuest(questInput({ basedOnQuestId: "q-nope" }));
    expect(copy.basedOnQuestId).toBeNull();
  });

  it("can't be changed by an edit", async () => {
    const copy = await api.createQuest(questInput({ basedOnQuestId: "q-food" }));
    const edited = await api.updateQuest(copy.id, { basedOnQuestId: "q-art" } as never);
    expect(edited.basedOnQuestId).toBe("q-food");
  });

  it("never reveals an invite-only or hidden origin's id", async () => {
    const fromSquad = await api.createQuest(questInput({ basedOnQuestId: "q-squad" }));
    expect(fromSquad.basedOnQuestId).toBeNull();
    expect((await api.getQuests()).find((q) => q.id === fromSquad.id)?.basedOnQuestId).toBeNull();

    const fromArt = await api.createQuest(questInput({ basedOnQuestId: "q-art" }));
    mutateDb((db) => {
      db.quests.find((q) => q.id === "q-art")!.hidden = true;
    });
    expect((await api.getQuest(fromArt.id)).basedOnQuestId).toBeNull();
    // Stored all the same, so the credit comes back if the origin is listed again.
    expect(loadDb().quests.find((q) => q.id === fromArt.id)?.basedOnQuestId).toBe("q-art");
  });
});
