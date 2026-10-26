import { beforeEach, describe, expect, it } from "vitest";
import { CREATE_DRAFT_KEY, EMPTY_DRAFT, useCreateDraft } from "../createDraft";

const draft = () => useCreateDraft.getState();
const stored = () => JSON.parse(localStorage.getItem(CREATE_DRAFT_KEY) ?? "null");

async function rehydrateFrom(raw: string) {
  localStorage.setItem(CREATE_DRAFT_KEY, raw);
  await useCreateDraft.persist.rehydrate();
}

beforeEach(() => {
  localStorage.clear();
  draft().reset();
});

describe("useCreateDraft", () => {
  it("adds stops up to 6, without repeats", () => {
    expect(draft().addStop("a")).toBe("added");
    expect(draft().addStop("a")).toBe("exists");
    for (const id of ["b", "c", "d", "e", "f"]) draft().addStop(id);
    expect(draft().addStop("g")).toBe("full");
    expect(draft().stopIds).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("removes a stop", () => {
    draft().addStop("a");
    draft().addStop("b");
    draft().removeStop("a");
    expect(draft().stopIds).toEqual(["b"]);
  });

  it("moves a stop up, and ignores the first or an out-of-range index", () => {
    ["a", "b", "c"].forEach((id) => draft().addStop(id));
    draft().moveStopUp(2);
    expect(draft().stopIds).toEqual(["a", "c", "b"]);
    draft().moveStopUp(0);
    draft().moveStopUp(5);
    expect(draft().stopIds).toEqual(["a", "c", "b"]);
  });

  it("sets detail fields and persists them", () => {
    draft().setFields({ title: "Suya crawl", selfPaced: true, cap: null });
    expect(draft()).toMatchObject({ title: "Suya crawl", selfPaced: true, cap: null });
    expect(stored().state.title).toBe("Suya crawl");
  });

  it("resets every field", () => {
    draft().addStop("a");
    useCreateDraft.setState({ title: "Night out", selfPaced: true, cap: 8 });
    draft().reset();
    expect(draft()).toMatchObject(EMPTY_DRAFT);
  });

  it("persists the fields under sq-create-draft, without the actions", () => {
    draft().addStop("stop-1");
    expect(stored().state).toEqual({ ...EMPTY_DRAFT, stopIds: ["stop-1"] });
  });

  it("rehydrates a valid stored draft", async () => {
    await rehydrateFrom(
      JSON.stringify({
        state: { ...EMPTY_DRAFT, stopIds: ["x", "y", "x"], title: "Saved", category: "beach" },
        version: 1,
      }),
    );
    expect(draft().stopIds).toEqual(["x", "y"]);
    expect(draft().title).toBe("Saved");
    expect(draft().category).toBe("beach");
  });

  it("loads a draft saved before visibility existed as public", async () => {
    const older: Partial<typeof EMPTY_DRAFT> = { ...EMPTY_DRAFT, title: "Old draft" };
    delete older.visibility;
    await rehydrateFrom(JSON.stringify({ state: older, version: 1 }));
    expect(draft().title).toBe("Old draft");
    expect(draft().visibility).toBe("public");
  });

  it("turns a free-text budget from an older draft into Flexible", async () => {
    await rehydrateFrom(
      JSON.stringify({ state: { ...EMPTY_DRAFT, title: "Kept", budget: "₦5k–₦10k" }, version: 1 }),
    );
    expect(draft().title).toBe("Kept");
    expect(draft().budget).toBe("flexible");
  });

  it("loads a draft saved before Run it back with empty copy fields", async () => {
    const older: Partial<typeof EMPTY_DRAFT> = { ...EMPTY_DRAFT, title: "Older", stopIds: ["a"] };
    delete older.routeStops;
    delete older.basedOnQuestId;
    delete older.droppedStops;
    await rehydrateFrom(JSON.stringify({ state: older, version: 1 }));
    expect(draft()).toMatchObject({ title: "Older", stopIds: ["a"], routeStops: [], basedOnQuestId: null, droppedStops: 0 });
  });

  it("fills the whole draft from a copy, and reset clears the copy's fields", () => {
    draft().addStop("old");
    draft().fill({
      ...EMPTY_DRAFT,
      stopIds: ["a", "b"],
      title: "Copy",
      routeStops: [{ stopId: "a", estTimeText: "2 hrs", tip: "Go early" }],
      basedOnQuestId: "q-1",
      droppedStops: 1,
    });
    expect(draft()).toMatchObject({ stopIds: ["a", "b"], title: "Copy", basedOnQuestId: "q-1", droppedStops: 1 });
    expect(stored().state.routeStops).toEqual([{ stopId: "a", estTimeText: "2 hrs", tip: "Go early" }]);
    draft().reset();
    expect(draft()).toMatchObject(EMPTY_DRAFT);
  });

  it("ignores a stored draft that doesn't parse", async () => {
    draft().addStop("kept");
    for (const bad of [
      JSON.stringify({ state: { ...EMPTY_DRAFT, category: "<script>" }, version: 1 }),
      JSON.stringify({ state: { ...EMPTY_DRAFT, stopIds: "abc" }, version: 1 }),
      JSON.stringify({
        state: { ...EMPTY_DRAFT, stopIds: ["1", "2", "3", "4", "5", "6", "7"] },
        version: 1,
      }),
      "not json",
    ]) {
      await rehydrateFrom(bad);
      expect(draft().stopIds).toEqual(["kept"]);
      expect(draft().category).toBe("food");
    }
  });
});
