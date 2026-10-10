import { describe, expect, it } from "vitest";
import { QUEST_BUDGETS } from "./api/types";
import {
  budgetLabel,
  budgetShortLabel,
  formatNumber,
  formatQuestDate,
  formatQuestDay,
  levelStars,
} from "./format";

describe("formatQuestDay", () => {
  it("gives the weekday, date and month only", () => {
    expect(formatQuestDay(new Date(2026, 9, 17, 9, 0).toISOString())).toBe("Sat 17 Oct");
  });
});

describe("formatQuestDate", () => {
  it("matches the prototype's wording in local time", () => {
    expect(formatQuestDate(new Date(2026, 9, 10, 10, 0).toISOString())).toBe("Sat 10 Oct, 10:00am");
    expect(formatQuestDate(new Date(2026, 9, 16, 16, 5).toISOString())).toBe("Fri 16 Oct, 4:05pm");
  });

  it("shows midnight and noon as 12", () => {
    expect(formatQuestDate(new Date(2026, 9, 10, 0, 30).toISOString())).toBe("Sat 10 Oct, 12:30am");
    expect(formatQuestDate(new Date(2026, 9, 10, 12, 0).toISOString())).toBe("Sat 10 Oct, 12:00pm");
  });
});

describe("levelStars", () => {
  it("gives one star per level, capped at five", () => {
    expect(levelStars(1)).toBe("★");
    expect(levelStars(5)).toBe("★★★★★");
    expect(levelStars(6)).toBe("★★★★★+");
  });
});

describe("formatNumber", () => {
  it("adds thousands separators", () => {
    expect(formatNumber(1280)).toBe("1,280");
  });
});

describe("budgetLabel", () => {
  it("names every budget band, in the select's order", () => {
    expect(QUEST_BUDGETS.map(budgetLabel)).toEqual([
      "Free",
      "Under ₦5,000",
      "₦5,000–₦15,000",
      "₦15,000–₦30,000",
      "Over ₦30,000",
      "Flexible",
    ]);
  });
});

describe("budgetShortLabel", () => {
  it("shortens every band for cards and the quest page", () => {
    expect(QUEST_BUDGETS.map(budgetShortLabel)).toEqual([
      "Free",
      "Under ₦5k",
      "₦5k–₦15k",
      "₦15k–₦30k",
      "Over ₦30k",
      "Flexible",
    ]);
  });
});
