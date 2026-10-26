import { beforeEach, describe, expect, it } from "vitest";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { DEFAULT_EST_TIME, draftRouteInput } from "../questForm";
import { droppedStopsNote, runItBackDraft } from "../runItBack";

const api = createMockAdapter({ latency: () => 0 });

beforeEach(() => {
  localStorage.clear();
  resetMockDb();
});

describe("runItBackDraft", () => {
  it("copies the stops in order with each quest stop's time and tip", async () => {
    const draft = runItBackDraft(await api.getQuest("q-mine"));
    expect(draft.stopIds).toEqual(["stop-tejuosho-market", "stop-amala-shitta", "stop-jaekel-house"]);
    expect(draft.routeStops).toEqual([
      // Tejuosho's own tip is the food run's, so this quest's tip is copied.
      { stopId: "stop-tejuosho-market", estTimeText: "45 min", tip: "Grab puff-puff to share while you walk the stalls." },
      { stopId: "stop-amala-shitta", estTimeText: "1 hr", tip: "One wrap of amala each, then move on." },
      { stopId: "stop-jaekel-house", estTimeText: "45 min", tip: "Walk off the food on the old railway grounds." },
    ]);
    expect(draft).toMatchObject({ basedOnQuestId: "q-mine", droppedStops: 0, selfPaced: true });
  });

  it("keeps the details but leaves the date and WhatsApp link empty", async () => {
    const quest = await api.getQuest("q-food");
    expect(quest.whatsappUrl).toBeNull(); // Not joined, so the API doesn't send it anyway.
    const draft = runItBackDraft(quest);
    expect(draft).toMatchObject({
      title: "The Lagos food run",
      description: quest.description,
      category: "food",
      budget: quest.budget,
      duration: "5–6 hrs",
      visibility: "public",
      cap: 6,
      selfPaced: false,
      scheduledAt: "",
      whatsappUrl: "",
    });
    // A stop whose quest tip is its own tip sends null, as publishing expects.
    expect(draft.routeStops[0]).toEqual({ stopId: "stop-tejuosho-market", estTimeText: "45 min", tip: null });
  });

  it("keeps an invite-only quest invite only", async () => {
    expect(runItBackDraft(await api.getQuest("q-squad")).visibility).toBe("invite_only");
  });

  it("leaves archived stops out and counts them", async () => {
    mutateDb((db) => {
      db.stops.find((s) => s.id === "stop-amala-shitta")!.status = "archived";
    });
    const draft = runItBackDraft(await api.getQuest("q-mine"));
    expect(draft.stopIds).toEqual(["stop-tejuosho-market", "stop-jaekel-house"]);
    expect(draft.routeStops.map((s) => s.stopId)).toEqual(draft.stopIds);
    expect(draft.droppedStops).toBe(1);
  });
});

describe("droppedStopsNote", () => {
  it("says how many stops were left out", () => {
    expect(droppedStopsNote(1)).toBe("1 stop is no longer available");
    expect(droppedStopsNote(2)).toBe("2 stops are no longer available");
  });
});

describe("draftRouteInput", () => {
  it("uses a copied stop's time and tip, and the default for stops added since", () => {
    const copied = [{ stopId: "a", estTimeText: "2 hrs", tip: "Go early" }];
    expect(draftRouteInput(["b", "a"], copied)).toEqual([
      { stopId: "b", estTimeText: DEFAULT_EST_TIME },
      { stopId: "a", estTimeText: "2 hrs", tip: "Go early" },
    ]);
  });
});
