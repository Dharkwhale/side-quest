import { describe, expect, it } from "vitest";
import type { QuestListItem } from "@/lib/api/types";
import {
  discoverSearch,
  filterDiscoverQuests,
  filterRegionsByCity,
  matchesWhen,
  parseCity,
  parseWhen,
  questMatchesCity,
  regionInCity,
  sortBySchedule,
  stopMatchesCity,
} from "./filters";

describe("parseCity / parseWhen", () => {
  it("accepts known cities only", () => {
    expect(parseCity("lagos")).toBe("lagos");
    expect(parseCity("ibadan")).toBe("ibadan");
    expect(parseCity(null)).toBeNull();
    expect(parseCity("abuja")).toBeNull();
  });

  it("defaults when to any", () => {
    expect(parseWhen(null)).toBe("any");
    expect(parseWhen("week")).toBe("week");
    expect(parseWhen("nope")).toBe("any");
  });
});

describe("discoverSearch", () => {
  it("omits defaults", () => {
    expect(discoverSearch({})).toBe("");
    expect(discoverSearch({ when: "any" })).toBe("");
    expect(discoverSearch({ city: "lagos", when: "today", category: "food" })).toBe(
      "?category=food&city=lagos&when=today",
    );
  });
});

describe("matchesWhen", () => {
  const wed = new Date(2026, 9, 28, 12); // Wed 28 Oct 2026 local

  it("any matches everything", () => {
    expect(matchesWhen(null, "any", wed)).toBe(true);
    expect(matchesWhen("2026-10-28T10:00:00.000Z", "any", wed)).toBe(true);
  });

  it("self_paced only when unscheduled", () => {
    expect(matchesWhen(null, "self_paced", wed)).toBe(true);
    expect(matchesWhen("2026-10-28T10:00:00.000Z", "self_paced", wed)).toBe(false);
  });

  it("today matches the local calendar day", () => {
    const sameDay = new Date(2026, 9, 28, 18).toISOString();
    const nextDay = new Date(2026, 9, 29, 8).toISOString();
    expect(matchesWhen(sameDay, "today", wed)).toBe(true);
    expect(matchesWhen(nextDay, "today", wed)).toBe(false);
  });

  it("week is the next 7 local days including today", () => {
    const inWeek = new Date(2026, 10, 3, 9).toISOString(); // Tue 3 Nov
    const outside = new Date(2026, 10, 5, 9).toISOString(); // Thu 5 Nov
    expect(matchesWhen(inWeek, "week", wed)).toBe(true);
    expect(matchesWhen(outside, "week", wed)).toBe(false);
  });

  it("weekend is the coming Sat–Sun", () => {
    const sat = new Date(2026, 9, 31, 10).toISOString();
    const mon = new Date(2026, 10, 2, 10).toISOString();
    expect(matchesWhen(sat, "weekend", wed)).toBe(true);
    expect(matchesWhen(mon, "weekend", wed)).toBe(false);
  });
});

describe("city ↔ region", () => {
  it("maps Lagos and Ibadan region ids", () => {
    expect(regionInCity("main", "lagos")).toBe(true);
    expect(regionInCity("ibadan-north", "lagos")).toBe(false);
    expect(regionInCity("ibadan-north", "ibadan")).toBe(true);
    expect(regionInCity("old-ibadan", "ibadan")).toBe(true);
  });

  it("matches stops by region city", () => {
    expect(stopMatchesCity({ regionId: "lekki" }, "lagos")).toBe(true);
    expect(stopMatchesCity({ regionId: "old-ibadan" }, "lagos")).toBe(false);
    expect(stopMatchesCity({ regionId: "ibadan-north" }, null)).toBe(true);
  });

  it("matches quests when every stop is in the city", () => {
    const lagosQuest = {
      stops: [
        { stop: { regionId: "main" as const } },
        { stop: { regionId: "island" as const } },
      ],
    };
    const ibadanQuest = {
      stops: [
        { stop: { regionId: "ibadan-north" as const } },
        { stop: { regionId: "old-ibadan" as const } },
      ],
    };
    expect(questMatchesCity(lagosQuest, "lagos")).toBe(true);
    expect(questMatchesCity(lagosQuest, "ibadan")).toBe(false);
    expect(questMatchesCity(ibadanQuest, "ibadan")).toBe(true);
  });

  it("filters region lists by city", () => {
    const regions = [
      { id: "main" as const },
      { id: "ibadan-north" as const },
      { id: "old-ibadan" as const },
    ];
    expect(filterRegionsByCity(regions, null).map((r) => r.id)).toEqual([
      "main",
      "ibadan-north",
      "old-ibadan",
    ]);
    expect(filterRegionsByCity(regions, "lagos").map((r) => r.id)).toEqual(["main"]);
    expect(filterRegionsByCity(regions, "ibadan").map((r) => r.id)).toEqual([
      "ibadan-north",
      "old-ibadan",
    ]);
  });
});

describe("sortBySchedule / filterDiscoverQuests", () => {
  function quest(
    id: string,
    scheduledAt: string | null,
    regionId: "main" | "ibadan-north" = "main",
  ): QuestListItem {
    return {
      id,
      title: id,
      scheduledAt,
      stops: [
        {
          position: 0,
          estTimeText: "",
          tip: "",
          stop: {
            id: `s-${id}`,
            name: id,
            areaId: "a",
            areaName: "A",
            regionId,
            category: "food",
            icon: "🍜",
            tip: "",
            lat: 0,
            lng: 0,
            status: "live",
            discoveredBy: null,
            discoveredByHandle: null,
            isPartner: false,
            partnerPerk: null,
            checkInRadiusM: null,
            maxAccuracyM: null,
          },
        },
      ],
    } as QuestListItem;
  }

  it("sorts soonest first with self-paced last", () => {
    const sorted = sortBySchedule([
      quest("late", "2026-11-02T10:00:00.000Z"),
      quest("open", null),
      quest("soon", "2026-10-29T10:00:00.000Z"),
    ]);
    expect(sorted.map((q) => q.id)).toEqual(["soon", "late", "open"]);
  });

  it("filters by city and when, then sorts", () => {
    const wed = new Date(2026, 9, 28, 12);
    const list = [
      quest("lagos-today", new Date(2026, 9, 28, 15).toISOString(), "main"),
      quest("lagos-later", new Date(2026, 10, 1, 15).toISOString(), "main"),
      quest("ibadan-today", new Date(2026, 9, 28, 16).toISOString(), "ibadan-north"),
    ];
    const out = filterDiscoverQuests(list, "lagos", "today", wed);
    expect(out.map((q) => q.id)).toEqual(["lagos-today"]);
  });
});
