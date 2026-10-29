import { describe, expect, it } from "vitest";
import { asCategory, mapApiQuestListItem, type ApiQuestListItem } from "./mapQuest";

const sample: ApiQuestListItem = {
  id: "deac056c-d9b9-4311-82c3-780143b91c6b",
  title: "Sunset and suya",
  category: "date",
  level: 2,
  visibility: "public",
  scheduled_at: "2026-11-01T09:00:00.000Z",
  self_paced: false,
  budget: "5k_15k",
  budget_label: "₦5k–₦15k",
  duration_text: "3 hours",
  cap: 8,
  player_count: 2,
  creator: {
    id: "c187065a-4324-45fe-ad2b-a3e49204d2f3",
    handle: "demo_chidi",
    first_name: "Chidi",
    avatar_emoji: "🐼",
  },
  stops: [
    {
      id: "e89b82fc-96a2-4af3-992d-659e09789a7d",
      name: "Lekki-Ikoyi Link Bridge",
      icon: "🌉",
      category: "photography",
      area: "Ikoyi",
      region: "Ikoyi, VI and the harbour",
    },
    {
      id: "6039e1d6-3e98-466e-b974-b917d7dd82c9",
      name: "Obalende Suya Spot",
      icon: "🍢",
      category: "food",
      area: "Ikoyi",
      region: "Ikoyi, VI and the harbour",
    },
  ],
  areas: ["Ikoyi"],
  my_status: null,
  based_on: null,
};

describe("asCategory", () => {
  it("maps API photography onto the photo token", () => {
    expect(asCategory("photography")).toBe("photo");
    expect(asCategory("date")).toBe("date");
  });
});

describe("mapApiQuestListItem", () => {
  it("flattens the Discover sample onto QuestListItem", () => {
    const view = mapApiQuestListItem(sample);
    expect(view).toMatchObject({
      id: sample.id,
      title: "Sunset and suya",
      category: "date",
      level: 2,
      budget: "5k_15k",
      durationText: "3 hours",
      playerCount: 2,
      myStatus: "none",
      basedOnQuestId: null,
      description: "",
      creator: { name: "Chidi", handle: "demo_chidi", avatarEmoji: "🐼" },
    });
    expect(view.stops).toHaveLength(2);
    expect(view.stops[0]).toMatchObject({
      position: 1,
      stop: {
        name: "Lekki-Ikoyi Link Bridge",
        category: "photo",
        areaName: "Ikoyi",
        regionId: "ikoyi",
        icon: "🌉",
      },
    });
    expect(view.stops[1]?.stop.category).toBe("food");
    expect(view.isLive).toBe(false);
    expect(view.isCreator).toBe(false);
    expect(view.canEdit).toBe(false);
    expect(view.myCheckIns).toEqual([]);
  });

  it("treats self-paced and null schedule as live", () => {
    expect(
      mapApiQuestListItem({
        ...sample,
        scheduled_at: null,
        self_paced: true,
      }).isLive,
    ).toBe(true);
  });
});
