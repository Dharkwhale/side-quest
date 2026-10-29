import { describe, expect, it } from "vitest";
import { splitMyQuests } from "@/lib/history";
import { mapApiMe, type ApiMeResponse } from "./mapMe";

const sample: ApiMeResponse = {
  id: "bad5cc13-18f0-4289-bee7-4e95cebaad6f",
  email: "kemi@example.com",
  name: "Kemi",
  handle: "kemi",
  avatar_emoji: "🐬",
  role: "player",
  has_password: false,
  xp_total: 240,
  qp_total: 0,
  level: 1,
  quests: {
    created: [],
    joined: [],
    past: [
      {
        id: "99b1ea10-61e7-48e4-b5ef-8ff4bbe8140d",
        title: "Yaba to Lekki food + art",
        category: "food",
        level: 2,
        visibility: "public",
        scheduled_at: null,
        self_paced: true,
        budget: "15k_30k",
        duration_text: "Half a day",
        cap: null,
        player_count: 2,
        creator: {
          id: "dadd86d3-b9ab-46e0-9908-cde790c4de21",
          handle: "tolu",
          first_name: "Tolu",
          avatar_emoji: "🐙",
        },
        stops: [
          {
            id: "5aca533f-816a-4158-92b8-f399e78bf96d",
            name: "Yaba Market Suya Spot",
            icon: "🍢",
            category: "food",
            area: "Yaba",
            region: "Mainland",
          },
          {
            id: "e4cb1791-942d-497f-9bb6-d993478fa4bf",
            name: "Nike Art Gallery",
            icon: "🎨",
            category: "art",
            area: "Tarkwa Bay",
            region: "Ikoyi, VI and the harbour",
          },
        ],
        my_status: "joined",
        based_on: null,
        progress: { checked_in: 2, total: 2 },
        completed: true,
      },
    ],
  },
  suggestions: [
    {
      id: "s1",
      name: "My cousin's kitchen",
      area: "Surulere",
      category: "food",
      reason: "Best jollof.",
      has_visited: true,
      status: "pending",
      reject_reason: null,
      stop_id: null,
      reviewed_at: null,
    },
  ],
};

describe("mapApiMe", () => {
  it("maps profile totals and folds past into joined for history split", () => {
    const me = mapApiMe(sample);
    expect(me.user).toMatchObject({
      handle: "kemi",
      avatarEmoji: "🐬",
      xpTotal: 240,
      qpTotal: 0,
      level: 1,
      role: "player",
    });
    expect(me.suggestions[0]).toMatchObject({
      name: "My cousin's kitchen",
      areaId: "surulere",
      status: "pending",
    });

    const split = splitMyQuests(me, new Date("2026-10-29"));
    expect(split.created).toEqual([]);
    expect(split.joined).toEqual([]);
    expect(split.past).toHaveLength(1);
    expect(split.past[0]?.title).toBe("Yaba to Lekki food + art");
    expect(split.past[0]?.myCheckIns).toHaveLength(2);
  });

  it("puts past created quests under createdQuests", () => {
    const me = mapApiMe({
      ...sample,
      quests: {
        created: [],
        joined: [],
        past: [
          {
            ...sample.quests.past[0]!,
            creator: {
              id: sample.id,
              handle: "kemi",
              first_name: "Kemi",
              avatar_emoji: "🐬",
            },
          },
        ],
      },
      suggestions: [],
    });
    const split = splitMyQuests(me, new Date("2026-10-29"));
    expect(split.past[0]?.creator.handle).toBe("kemi");
    expect(me.createdQuests).toHaveLength(1);
    expect(me.joinedQuests).toHaveLength(0);
  });
});
