import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import type { CreateSuggestionInput } from "../../types";
import { loadDb } from "../db";
import { expectCode, setRole, setup } from "./helpers";

let api: ApiClient;

const suggestion = (overrides: Partial<CreateSuggestionInput> = {}): CreateSuggestionInput => ({
  name: "Kalakuta Café",
  areaId: "yaba",
  category: "food",
  reason: "Cold drinks and good music.",
  hasVisited: true,
  ...overrides,
});

beforeEach(() => {
  api = setup();
});

describe("createSuggestion", () => {
  it("needs a reason of 10 to 140 characters", async () => {
    await expectCode(api.createSuggestion(suggestion({ reason: "Too short" })), "VALIDATION");
    await expectCode(
      api.createSuggestion(suggestion({ reason: "x".repeat(141) })),
      "VALIDATION",
    );
    await expect(
      api.createSuggestion(suggestion({ reason: "x".repeat(10) })),
    ).resolves.toMatchObject({ status: "pending", userId: "u-you" });
  });

  it("rejects a name matching a live stop, ignoring case, spaces and punctuation", async () => {
    const attempt = api.createSuggestion(suggestion({ name: "freedom-PARK!" }));
    await expectCode(attempt, "DUPLICATE");
    await expect(attempt).rejects.toThrow(/^Freedom Park is already on the map$/);
  });

  it("rejects a name matching a pending suggestion", async () => {
    const attempt = api.createSuggestion(suggestion({ name: "JAZZ hole" }));
    await expectCode(attempt, "DUPLICATE");
    await expect(attempt).rejects.toThrow(/^Jazzhole is already in the review queue$/);
  });

  it("needs a name of 3 to 40 characters", async () => {
    await expectCode(api.createSuggestion(suggestion({ name: "Ab" })), "VALIDATION");
    await expectCode(api.createSuggestion(suggestion({ name: "x".repeat(41) })), "VALIDATION");
    await expect(
      api.createSuggestion(suggestion({ name: "x".repeat(40) })),
    ).resolves.toMatchObject({ status: "pending" });
  });

  it("allows 5 pending suggestions, then LIMIT_REACHED", async () => {
    for (let i = 1; i <= 5; i += 1) {
      await api.createSuggestion(suggestion({ name: `Place number ${"abcde"[i - 1]}` }));
    }
    await expectCode(api.createSuggestion(suggestion({ name: "One too many" })), "LIMIT_REACHED");
  });

  it("rejects unknown areas", async () => {
    await expectCode(api.createSuggestion(suggestion({ areaId: "atlantis" })), "VALIDATION");
  });
});

describe("approveSuggestion", () => {
  beforeEach(() => setRole("admin"));

  it("requires lat, lng and icon", async () => {
    await expectCode(
      api.approveSuggestion("s-jazzhole", { lat: 6.45, lng: 3.43 } as never),
      "VALIDATION",
    );
    await expectCode(
      api.approveSuggestion("s-jazzhole", { icon: "🎶" } as never),
      "VALIDATION",
    );
  });

  it("creates the stop with a discovery credit and pays +50 QP", async () => {
    const stop = await api.approveSuggestion("s-jazzhole", { lat: 6.45, lng: 3.43, icon: "🎶" });
    expect(stop).toMatchObject({
      name: "Jazzhole",
      areaId: "ikoyi",
      status: "live",
      discoveredBy: "u-tunde",
      tip: "Record store and café. A perfect slow stop on any art quest.",
    });

    const listed = (await api.getStops()).find((s) => s.id === stop.id);
    expect(listed?.discoveredByHandle).toBe("tunde");

    const db = loadDb();
    expect(db.suggestions.find((s) => s.id === "s-jazzhole")).toMatchObject({
      status: "approved",
      stopId: stop.id,
      reviewedBy: "u-you",
    });
    expect(
      db.ledger
        .filter((e) => e.userId === "u-tunde" && e.refId === "s-jazzhole")
        .map((e) => [e.kind, e.amount]),
    ).toEqual([["qp", 50]]);
  });

  it("credits the current player through getMe", async () => {
    setRole("player");
    const mine = await api.createSuggestion(suggestion());
    setRole("admin");
    await api.approveSuggestion(mine.id, { lat: 6.5, lng: 3.37, icon: "☕" });
    expect((await api.getMe()).user.qpTotal).toBe(390);
  });

  it("can't review the same suggestion twice", async () => {
    await api.approveSuggestion("s-jazzhole", { lat: 6.45, lng: 3.43, icon: "🎶" });
    await expectCode(
      api.approveSuggestion("s-jazzhole", { lat: 6.45, lng: 3.43, icon: "🎶" }),
      "CONFLICT",
    );
    await expectCode(api.rejectSuggestion("s-jazzhole", "Not enough info"), "CONFLICT");
  });
});

describe("rejectSuggestion", () => {
  it("records one of the fixed reasons", async () => {
    setRole("admin");
    await expectCode(api.rejectSuggestion("s-mamaput", "Meh" as never), "VALIDATION");
    const rejected = await api.rejectSuggestion("s-mamaput", "Not a public place");
    expect(rejected).toMatchObject({ status: "rejected", rejectReason: "Not a public place" });
  });
});

describe("getSuggestions", () => {
  it("flags names that look like a live stop", async () => {
    setRole("admin");
    const queue = await api.getSuggestions();
    expect(queue).toHaveLength(4);
    expect(queue.find((s) => s.id === "s-fpl")?.duplicateOf).toMatchObject({
      name: "Freedom Park",
      areaName: "Lagos Island",
    });
    expect(queue.find((s) => s.id === "s-jazzhole")?.duplicateOf).toBeNull();
  });
});
