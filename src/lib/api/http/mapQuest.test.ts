import { describe, expect, it } from "vitest";
import {
  asCategory,
  mapApiQuestDetail,
  mapApiQuestListItem,
  type ApiQuestDetail,
  type ApiQuestListItem,
} from "./mapQuest";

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

  it("maps live Ibadan region names onto Ibadan region ids", () => {
    const view = mapApiQuestListItem({
      ...sample,
      id: "ibadan-1",
      title: "Amala and markets",
      stops: [
        {
          id: "s1",
          name: "Bodija Market",
          icon: "🥬",
          category: "food",
          area: "Bodija",
          region: "Ibadan North",
        },
        {
          id: "s2",
          name: "Oja'ba Market",
          icon: "🌶️",
          category: "food",
          area: "Oja'ba",
          region: "Old Ibadan",
        },
      ],
    });
    expect(view.stops.map((s) => s.stop.regionId)).toEqual([
      "ibadan-north",
      "old-ibadan",
    ]);
  });
});

describe("mapApiQuestDetail", () => {
  const detailSample: ApiQuestDetail = {
    ...sample,
    description: "Catch the bridge at golden hour, then eat.",
    stops: [
      {
        position: 1,
        est_time_text: null,
        id: "e89b82fc-96a2-4af3-992d-659e09789a7d",
        name: "Lekki-Ikoyi Link Bridge",
        icon: "🌉",
        category: "photography",
        tip: "Best at sunset; people jog it in the morning.",
        area: "Ikoyi",
        region: "Ikoyi, VI and the harbour",
        lat: 6.445,
        lng: 3.437,
        is_partner: false,
        partner_perk: null,
        closed: false,
      },
      {
        position: 2,
        est_time_text: "45 min",
        id: "6039e1d6-3e98-466e-b974-b917d7dd82c9",
        name: "Obalende Suya Spot",
        icon: "🍢",
        category: "food",
        tip: "Ask for extra yaji on the side.",
        area: "Ikoyi",
        region: "Ikoyi, VI and the harbour",
        lat: 6.451,
        lng: 3.408,
        is_partner: true,
        partner_perk: "Free drink",
        closed: false,
      },
    ],
    players: [
      {
        id: "c187065a-4324-45fe-ad2b-a3e49204d2f3",
        handle: "demo_chidi",
        first_name: "Chidi",
        avatar_emoji: "🐼",
      },
      {
        id: "12a4fd69-295a-43b2-add8-916e740739ca",
        handle: "demo_seyi",
        first_name: "Seyi",
        avatar_emoji: "🐢",
      },
    ],
    whatsapp_url: null,
    my_check_ins: [{ stop_id: "e89b82fc-96a2-4af3-992d-659e09789a7d", verified: true }],
    is_live: false,
    my_completed: false,
    is_creator: false,
    can_edit: false,
    hidden: false,
  };

  it("maps detail fields the quest page needs", () => {
    const view = mapApiQuestDetail(detailSample);
    expect(view.description).toBe("Catch the bridge at golden hour, then eat.");
    expect(view.players).toEqual([
      { firstName: "Chidi", avatarEmoji: "🐼", startedAt: null },
      { firstName: "Seyi", avatarEmoji: "🐢", startedAt: null },
    ]);
    expect(view.whatsappUrl).toBeNull();
    expect(view.isLive).toBe(false);
    expect(view.myCheckIns).toEqual([
      { stopId: "e89b82fc-96a2-4af3-992d-659e09789a7d", verified: true },
    ]);
    expect(view.stops[0]).toMatchObject({
      position: 1,
      estTimeText: "",
      tip: "Best at sunset; people jog it in the morning.",
      stop: {
        lat: 6.445,
        lng: 3.437,
        category: "photo",
        isPartner: false,
      },
    });
    expect(view.stops[1]).toMatchObject({
      position: 2,
      estTimeText: "45 min",
      stop: { isPartner: true, partnerPerk: "Free drink" },
    });
  });
});
