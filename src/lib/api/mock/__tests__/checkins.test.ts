import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "../../client";
import { loadDb, mutateDb } from "../db";
import { expectCode, questInput, setRole, setup } from "./helpers";

let api: ApiClient;

const at = (stopId: string, unverified = false) =>
  unverified
    ? { stopId, lat: null, lng: null, accuracy: null, unverified: true }
    : { stopId, lat: 6.45, lng: 3.39, accuracy: 12 };

const PHOTO_STOPS = [
  "stop-jaekel-house",
  "stop-cathedral-church-of-christ",
  "stop-tafawa-balewa-square",
  "stop-lekki-ikoyi-link-bridge",
];

beforeEach(() => {
  api = setup();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("checkIn", () => {
  it("is only for joined players", async () => {
    await expectCode(api.checkIn("q-photo", at(PHOTO_STOPS[0])), "FORBIDDEN");

    mockWaitlist();
    await expectCode(api.checkIn("q-date", at("stop-rufus-bee")), "FORBIDDEN");
  });

  it("rejects stops that aren't on the quest", async () => {
    await api.joinQuest("q-photo");
    await expectCode(api.checkIn("q-photo", at("stop-tarkwa-bay")), "NOT_FOUND");
  });

  it("needs a location unless the check-in is unverified", async () => {
    await api.joinQuest("q-photo");
    await expectCode(
      api.checkIn("q-photo", { stopId: PHOTO_STOPS[0], lat: null, lng: null, accuracy: null }),
      "VALIDATION",
    );
  });

  it("awards 20 XP for a verified check-in", async () => {
    await api.joinQuest("q-photo");
    const result = await api.checkIn("q-photo", at(PHOTO_STOPS[0]));
    expect(result).toEqual({ verified: true, distanceM: 42, xpAwarded: 20, questCompleted: false });
    expect((await api.getMe()).user.xpTotal).toBe(1300);
    expect((await api.getQuest("q-photo")).myCheckIns).toEqual([
      { stopId: PHOTO_STOPS[0], verified: true },
    ]);
  });

  it("allows one check-in per stop per quest", async () => {
    await api.joinQuest("q-photo");
    await api.checkIn("q-photo", at(PHOTO_STOPS[0]));
    await expectCode(api.checkIn("q-photo", at(PHOTO_STOPS[0])), "DUPLICATE");
    await expectCode(api.checkIn("q-photo", at(PHOTO_STOPS[0], true)), "DUPLICATE");
  });

  it("completes the quest when every stop is done, in any order", async () => {
    await api.joinQuest("q-photo");
    for (const stopId of [PHOTO_STOPS[3], PHOTO_STOPS[1], PHOTO_STOPS[0]]) {
      await api.checkIn("q-photo", at(stopId));
    }
    const last = await api.checkIn("q-photo", at(PHOTO_STOPS[2]));
    // Golden hour walk is level 2: 20 for the stop + 2 × 100 for completion.
    expect(last).toMatchObject({ xpAwarded: 220, questCompleted: true });
    expect((await api.getQuest("q-photo")).myCompletedAt).not.toBeNull();
    expect((await api.getMe()).user.xpTotal).toBe(1280 + 4 * 20 + 200);
  });

  it("pays the creator 30 QP when another player completes their quest", async () => {
    await api.joinQuest("q-photo");
    for (const stopId of PHOTO_STOPS) await api.checkIn("q-photo", at(stopId));
    const creatorQp = loadDb().ledger.filter(
      (e) => e.userId === "u-damilola" && e.kind === "qp",
    );
    expect(creatorQp.map((e) => e.amount)).toEqual([30]);
  });
});

describe("checkIn live window", () => {
  it("throws NOT_LIVE for a quest scheduled on another day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 9, 8, 0));
    api = setup();
    await api.joinQuest("q-art"); // two days from now
    await expectCode(api.checkIn("q-art", at("stop-nike-art-gallery")), "NOT_LIVE");
  });

  it("opens on the scheduled day and closes the next day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 9, 8, 0));
    api = setup();
    await api.joinQuest("q-food"); // today at 10:00
    await expect(api.checkIn("q-food", at("stop-tejuosho-market"))).resolves.toMatchObject({
      verified: true,
    });

    vi.setSystemTime(new Date(2026, 9, 10, 9, 0));
    await expectCode(api.checkIn("q-food", at("stop-amala-shitta")), "NOT_LIVE");
  });

  it("is always live for self-paced quests", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 9, 8, 0));
    api = setup();
    await api.joinQuest("q-photo");
    vi.setSystemTime(new Date(2027, 2, 1, 23, 0));
    await expect(api.checkIn("q-photo", at(PHOTO_STOPS[0]))).resolves.toMatchObject({
      verified: true,
    });
  });
});

describe("unverified check-ins", () => {
  it("earn nothing until an admin approves them", async () => {
    await api.joinQuest("q-photo");
    const result = await api.checkIn("q-photo", at(PHOTO_STOPS[0], true));
    expect(result).toEqual({ verified: false, distanceM: null, xpAwarded: 0, questCompleted: false });
    expect((await api.getMe()).user.xpTotal).toBe(1280);

    setRole("admin");
    const [pending] = await api.getUnverifiedCheckIns();
    expect(pending).toMatchObject({ stopName: "Jaekel House", player: { handle: "you" } });
    await api.approveCheckIn(pending.id);
    expect((await api.getMe()).user.xpTotal).toBe(1300);
    expect(await api.getUnverifiedCheckIns()).toEqual([]);
    await expectCode(api.approveCheckIn(pending.id), "CONFLICT");
  });

  it("complete the quest when the last one is approved", async () => {
    await api.joinQuest("q-photo");
    for (const stopId of PHOTO_STOPS.slice(0, 3)) await api.checkIn("q-photo", at(stopId));
    const last = await api.checkIn("q-photo", at(PHOTO_STOPS[3], true));
    expect(last.questCompleted).toBe(false);

    setRole("admin");
    const [pending] = await api.getUnverifiedCheckIns();
    await api.approveCheckIn(pending.id);
    expect((await api.getQuest("q-photo")).myCompletedAt).not.toBeNull();
    expect((await api.getMe()).user.xpTotal).toBe(1280 + 4 * 20 + 200);
  });

  it("don't complete the quest while another stop is still unverified", async () => {
    await api.joinQuest("q-photo");
    await api.checkIn("q-photo", at(PHOTO_STOPS[0]));
    await api.checkIn("q-photo", at(PHOTO_STOPS[1]));
    await api.checkIn("q-photo", at(PHOTO_STOPS[2], true));
    await api.checkIn("q-photo", at(PHOTO_STOPS[3], true));

    setRole("admin");
    const [first, second] = await api.getUnverifiedCheckIns();
    await api.approveCheckIn(first.id);
    let quest = await api.getQuest("q-photo");
    expect(quest.myCompletedAt).toBeNull();
    expect(quest.myCheckIns.filter((c) => c.verified)).toHaveLength(3);
    expect((await api.getMe()).user.xpTotal).toBe(1280 + 3 * 20);

    await api.approveCheckIn(second.id);
    quest = await api.getQuest("q-photo");
    expect(quest.myCompletedAt).not.toBeNull();
    expect(quest.myCheckIns.every((c) => c.verified)).toBe(true);
  });

  it("pay the creator 30 QP when another player's last approval completes their quest", async () => {
    const created = await api.createQuest(questInput());
    const route = created.stops.map((s) => s.stop.id);
    const now = new Date().toISOString();
    mutateDb((db) => {
      db.questPlayers.push({
        questId: created.id,
        userId: "u-tunde",
        status: "joined",
        joinedAt: now,
        startedAt: null,
        completedAt: null,
      });
      route.forEach((stopId, i) =>
        db.checkIns.push({
          id: `c-tunde-${i}`,
          questId: created.id,
          stopId,
          userId: "u-tunde",
          accuracyM: null,
          distanceM: null,
          verified: i === 0,
          approvedBy: null,
          createdAt: now,
        }),
      );
    });
    const qpBefore = (await api.getMe()).user.qpTotal;
    const xpOf = (userId: string) =>
      loadDb()
        .ledger.filter((e) => e.userId === userId && e.kind === "xp")
        .reduce((sum, e) => sum + e.amount, 0);
    const tundeXpBefore = xpOf("u-tunde");

    setRole("admin");
    const approved = await api.approveCheckIn("c-tunde-1");
    expect(approved.verified).toBe(true);
    const player = loadDb().questPlayers.find((p) => p.questId === created.id && p.userId === "u-tunde");
    expect(player?.completedAt).not.toBeNull();
    expect(xpOf("u-tunde")).toBe(tundeXpBefore + 20 + created.level * 100);
    expect((await api.getMe()).user.qpTotal).toBe(qpBefore + 30);
  });
});

/** Puts the current player on q-date's waitlist. */
function mockWaitlist() {
  mutateDb((db) => {
    db.questPlayers.push({
      questId: "q-date",
      userId: "u-you",
      status: "waitlist",
      joinedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
    });
  });
}
