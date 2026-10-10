import { describe, expect, it } from "vitest";
import { createQuestSchema } from "@/lib/api/schemas";
import { QUEST_BUDGETS, type QuestDetail, type QuestStopView } from "@/lib/api/types";
import { EMPTY_DRAFT } from "@/lib/stores/createDraft";
import {
  DEFAULT_EST_TIME,
  canPublish,
  fromDraft,
  fromQuest,
  publishHint,
  questFormSchema,
  routeInput,
  toDraft,
  nextQuarterHour,
  toLocalInput,
  toQuestInput,
  type QuestFormValues,
} from "../questForm";

const NOW = new Date(2026, 9, 10, 12, 0); // Sat 10 Oct 2026, noon, local time.
const schema = (keepScheduledAt?: string) => questFormSchema({ now: () => NOW, keepScheduledAt });

const VALID: QuestFormValues = {
  title: "Suya crawl",
  description: "",
  category: "food",
  scheduledAt: "2026-10-12T18:30",
  selfPaced: false,
  cap: "6",
  budget: "flexible",
  duration: "",
  whatsappUrl: "",
  visibility: "public",
};

function errors(values: Partial<QuestFormValues>, keep?: string) {
  const result = schema(keep).safeParse({ ...VALID, ...values });
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("questFormSchema", () => {
  it("accepts a scheduled quest and a self-paced one with no date or spots", () => {
    expect(errors({})).toEqual({});
    expect(errors({ selfPaced: true, scheduledAt: "", cap: "" })).toEqual({});
  });

  it("needs a date and time unless self-paced", () => {
    expect(errors({ scheduledAt: "" })).toEqual({
      scheduledAt: "Pick a date and time, or make it self-paced",
    });
  });

  it("rejects a time that has passed, unless Edit keeps the quest's own time", () => {
    expect(errors({ scheduledAt: "2026-10-10T11:59" })).toEqual({
      scheduledAt: "That time has passed",
    });
    expect(errors({ scheduledAt: "2026-10-10T12:00" })).toEqual({});
    expect(errors({ scheduledAt: "2026-10-10T09:00" }, "2026-10-10T09:00")).toEqual({});
  });

  it("keeps spots between 2 and 30", () => {
    for (const cap of ["", "1", "31", "2.5", "abc"]) {
      expect(errors({ cap })).toEqual({ cap: "Max players must be 2 to 30" });
    }
    expect(errors({ cap: "2" })).toEqual({});
    expect(errors({ cap: "30" })).toEqual({});
  });

  it("takes only the budget bands", () => {
    for (const budget of QUEST_BUDGETS) expect(errors({ budget })).toEqual({});
    expect(Object.keys(errors({ budget: "₦5k–₦10k" as never }))).toEqual(["budget"]);
  });

  it("limits the name, plan and duration", () => {
    expect(errors({ title: "   " }).title).toBe("Give your quest a name");
    expect(errors({ title: "x".repeat(41) }).title).toBe("At most 40 characters");
    expect(errors({ description: "x".repeat(161) }).description).toBe("At most 160 characters");
    expect(errors({ duration: "x".repeat(31) }).duration).toBe("At most 30 characters");
  });

  it("only takes WhatsApp group invite links", () => {
    expect(errors({ whatsappUrl: "https://chat.whatsapp.com/AbC123" })).toEqual({});
    for (const url of [
      "http://chat.whatsapp.com/AbC123",
      "https://chat.whatsapp.com.evil.com/x",
      "javascript:alert(1)",
      "https://wa.me/234800",
    ]) {
      expect(errors({ whatsappUrl: url }).whatsappUrl).toMatch(/^Use a WhatsApp group invite link/);
    }
  });
});

describe("publish rules", () => {
  it("needs 2 stops and a name, with the prototype's hints", () => {
    expect(canPublish(1, "Name")).toBe(false);
    expect(canPublish(2, "  ")).toBe(false);
    expect(canPublish(2, "Name")).toBe(true);
    expect(publishHint(1, "Name")).toBe("Add at least 2 stops to publish.");
    expect(publishHint(3, " ")).toBe("Give your quest a name.");
    expect(publishHint(3, "Name")).toBe("Ready: 3 stops, level 3.");
  });
});

const stopView = (id: string, tip: string, questTip = tip, estTimeText = "45 min"): QuestStopView => ({
  position: 1,
  estTimeText,
  tip: questTip,
  stop: { id, tip } as QuestStopView["stop"],
});

describe("routeInput", () => {
  it("gives new stops the default time, and keeps a kept stop's time and own tip", () => {
    const existing = [stopView("a", "Stop tip"), stopView("b", "Stop tip", "Quest tip", "2 hrs")];
    expect(routeInput(["c", "b", "a"], existing)).toEqual([
      { stopId: "c", estTimeText: DEFAULT_EST_TIME },
      { stopId: "b", estTimeText: "2 hrs", tip: "Quest tip" },
      { stopId: "a", estTimeText: "45 min", tip: null },
    ]);
  });
});

describe("toQuestInput", () => {
  const stops = routeInput(["a", "b", "c"]);

  it("builds a body the API schema accepts, with the prototype's defaults", () => {
    const input = toQuestInput(VALID, stops);
    expect(input).toMatchObject({
      title: "Suya crawl",
      description: "A 3-stop food quest across Lagos.",
      scheduledAt: new Date(2026, 9, 12, 18, 30).toISOString(),
      cap: 6,
      budget: "flexible",
      durationText: "Flexible",
      whatsappUrl: null,
      visibility: "public",
    });
    expect(createQuestSchema.safeParse(input).success).toBe(true);
  });

  it("drops the date and max players when self-paced", () => {
    const input = toQuestInput({ ...VALID, selfPaced: true }, stops);
    expect(input.scheduledAt).toBeNull();
    expect(input.cap).toBeNull();
  });
});

describe("draft and quest conversions", () => {
  it("starts an empty draft public at 6 players and round-trips it", () => {
    const values = fromDraft(EMPTY_DRAFT);
    expect(values.visibility).toBe("public");
    expect(toDraft({ ...values, visibility: "invite_only" }).visibility).toBe("invite_only");
    expect(values.cap).toBe("6");
    expect(toDraft({ ...values, cap: "" }).cap).toBeNull();
    expect(toDraft({ ...values, cap: "12" }).cap).toBe(12);
  });

  it("prefills Edit from a quest", () => {
    const quest = {
      title: "Night out",
      description: "Plan",
      category: "date",
      scheduledAt: new Date(2026, 9, 12, 18, 30).toISOString(),
      cap: null,
      budget: "under_5k",
      durationText: "3 hrs",
      whatsappUrl: null,
      visibility: "invite_only",
      stops: [],
    } as unknown as QuestDetail;
    expect(fromQuest(quest)).toEqual({
      title: "Night out",
      description: "Plan",
      category: "date",
      scheduledAt: "2026-10-12T18:30",
      selfPaced: false,
      cap: "6",
      budget: "under_5k",
      duration: "3 hrs",
      whatsappUrl: "",
      visibility: "invite_only",
    });
    expect(fromQuest({ ...quest, scheduledAt: null }).selfPaced).toBe(true);
  });

  it("shows publish's filled-in defaults as blank on Edit", () => {
    const quest = {
      title: "Night out",
      description: "A 2-stop date & friends quest across Lagos.",
      category: "date",
      scheduledAt: null,
      cap: null,
      budget: "flexible",
      durationText: "Flexible",
      whatsappUrl: null,
      stops: [{}, {}],
    } as unknown as QuestDetail;
    expect(fromQuest(quest)).toMatchObject({ description: "", budget: "flexible", duration: "" });
  });

  it("rounds up to the next quarter hour for the picker's min", () => {
    const at = (h: number, m: number, sec = 0, day = 10) =>
      toLocalInput(nextQuarterHour(new Date(2026, 9, day, h, m, sec)));
    expect(at(10, 1)).toBe("2026-10-10T10:15");
    expect(at(10, 15)).toBe("2026-10-10T10:15");
    expect(at(10, 15, 30)).toBe("2026-10-10T10:30");
    expect(at(10, 46)).toBe("2026-10-10T11:00");
    expect(at(23, 50)).toBe("2026-10-11T00:00");
  });

  it("formats datetime-local values with zero padding", () => {
    expect(toLocalInput(new Date(2026, 0, 5, 7, 3))).toBe("2026-01-05T07:03");
  });
});
