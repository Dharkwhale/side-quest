import { describe, expect, it } from "vitest";
import type { QuestListItem } from "./api/types";
import { hasEnded, splitMyQuests } from "./history";

const NOW = new Date(2026, 9, 10, 15, 0); // Sat 10 Oct 2026, 3pm local.
const at = (day: number, hour = 10) => new Date(2026, 9, day, hour, 0).toISOString();

const quest = (id: string, fields: Partial<QuestListItem> = {}) =>
  ({ id, scheduledAt: null, myCompletedAt: null, ...fields }) as QuestListItem;

describe("hasEnded", () => {
  it("ends a scheduled quest once its day is over", () => {
    expect(hasEnded(quest("a", { scheduledAt: at(9, 23) }), NOW)).toBe(true);
    // Earlier today still counts as today: check-in stays open all day.
    expect(hasEnded(quest("b", { scheduledAt: at(10, 9) }), NOW)).toBe(false);
    expect(hasEnded(quest("c", { scheduledAt: at(11) }), NOW)).toBe(false);
  });

  it("ends a scheduled quest whether or not the player finished it", () => {
    expect(hasEnded(quest("a", { scheduledAt: at(9), myCompletedAt: at(9, 18) }), NOW)).toBe(true);
    expect(hasEnded(quest("b", { scheduledAt: at(11), myCompletedAt: at(10, 12) }), NOW)).toBe(false);
  });

  it("ends a self-paced quest only once the player completed it", () => {
    expect(hasEnded(quest("a"), NOW)).toBe(false);
    expect(hasEnded(quest("b", { myCompletedAt: at(10, 12) }), NOW)).toBe(true);
  });
});

describe("splitMyQuests", () => {
  it("moves ended quests from both lists into Past, newest end first", () => {
    const split = splitMyQuests(
      {
        createdQuests: [
          quest("upcoming", { scheduledAt: at(12) }),
          quest("created-past", { scheduledAt: at(3) }),
        ],
        joinedQuests: [
          quest("joined-live"),
          quest("joined-done", { myCompletedAt: at(8, 18) }),
          quest("joined-past", { scheduledAt: at(5) }),
        ],
      },
      NOW,
    );
    expect(split.created.map((q) => q.id)).toEqual(["upcoming"]);
    expect(split.joined.map((q) => q.id)).toEqual(["joined-live"]);
    expect(split.past.map((q) => q.id)).toEqual(["joined-done", "joined-past", "created-past"]);
  });
});
