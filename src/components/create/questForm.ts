// The quest details form shared by Create and Edit: its values, its Zod
// schema, and the conversions to and from the draft, the API input and an
// existing quest. The adapter re-validates the result with createQuestSchema.

import { z } from "zod";
import {
  QUEST_CAP_MAX,
  QUEST_CAP_MIN,
  QUEST_DESCRIPTION_MAX,
  QUEST_SHORT_TEXT_MAX,
  QUEST_STOPS_MAX,
  QUEST_STOPS_MIN,
  QUEST_TITLE_MAX,
  WHATSAPP_URL_PATTERN,
  categorySchema,
} from "@/lib/api/schemas";
import {
  QUEST_BUDGETS,
  QUEST_VISIBILITIES,
  type CreateQuestInput,
  type QuestListItem,
  type QuestStopInput,
  type QuestBudget,
  type QuestStopView,
  type QuestVisibility,
} from "@/lib/api/types";
import type { CreateDraftFields, DraftDetails } from "@/lib/stores/createDraft";
import { CATEGORIES, type Category } from "@/lib/tokens";

/** Max players a new quest starts with, the creator included. */
export const DEFAULT_CAP = 6;
/** Time per stop for a new route, as in the prototype's publish(). */
export const DEFAULT_EST_TIME = "~1 hr";

/** What the inputs hold. cap (Max players) is the number input's raw text. */
export interface QuestFormValues {
  title: string;
  description: string;
  category: Category;
  /** A datetime-local value, "" while unset. */
  scheduledAt: string;
  selfPaced: boolean;
  cap: string;
  budget: QuestBudget;
  duration: string;
  whatsappUrl: string;
  visibility: QuestVisibility;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A date as a datetime-local value in the device's time zone: "2026-10-12T18:30". */
export function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

const QUARTER_HOUR_MS = 15 * 60_000;

/** The next quarter hour at or after a time: 10:01 → 10:15, 10:15:00 → 10:15. */
export function nextQuarterHour(date: Date): Date {
  // Every real time zone offset is a whole number of quarter hours.
  return new Date(Math.ceil(date.getTime() / QUARTER_HOUR_MS) * QUARTER_HOUR_MS);
}

export interface QuestFormOptions {
  now?: () => Date;
  /**
   * Edit only: the time the quest already has. It may stay as it is even
   * if it has passed, so other changes can still be saved.
   */
  keepScheduledAt?: string;
}

export function questFormSchema({ now = () => new Date(), keepScheduledAt }: QuestFormOptions = {}) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Give your quest a name")
        .max(QUEST_TITLE_MAX, `At most ${QUEST_TITLE_MAX} characters`),
      description: z
        .string()
        .trim()
        .max(QUEST_DESCRIPTION_MAX, `At most ${QUEST_DESCRIPTION_MAX} characters`),
      category: categorySchema,
      scheduledAt: z.string(),
      selfPaced: z.boolean(),
      cap: z.string(),
      budget: z.enum(QUEST_BUDGETS),
      duration: z
        .string()
        .trim()
        .max(QUEST_SHORT_TEXT_MAX, `At most ${QUEST_SHORT_TEXT_MAX} characters`),
      whatsappUrl: z
        .string()
        .trim()
        .refine(
          (url) => url === "" || WHATSAPP_URL_PATTERN.test(url),
          "Use a WhatsApp group invite link: https://chat.whatsapp.com/…",
        ),
      visibility: z.enum(QUEST_VISIBILITIES),
    })
    .superRefine((values, ctx) => {
      if (values.selfPaced) return;

      const when = values.scheduledAt;
      if (!when || Number.isNaN(Date.parse(when))) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledAt"],
          message: "Pick a date and time, or make it self-paced",
        });
      } else if (when !== keepScheduledAt && when < toLocalInput(now())) {
        // Same fixed-width format, so the strings compare like the times.
        ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "That time has passed" });
      }

      const cap = Number(values.cap);
      if (
        values.cap.trim() === "" ||
        !Number.isInteger(cap) ||
        cap < QUEST_CAP_MIN ||
        cap > QUEST_CAP_MAX
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["cap"],
          message: `Max players must be ${QUEST_CAP_MIN} to ${QUEST_CAP_MAX}`,
        });
      }
    }) satisfies z.ZodType<QuestFormValues, QuestFormValues>;
}

// -- Publish rules -----------------------------------------------------------

export function canPublish(stopCount: number, title: string): boolean {
  return stopCount >= QUEST_STOPS_MIN && title.trim() !== "";
}

/** Level is the stop count, capped at 6 (PRD). */
export const questLevel = (stopCount: number) => Math.min(stopCount, QUEST_STOPS_MAX);

/** The line under Publish, in the prototype's pubHint() words. */
export function publishHint(stopCount: number, title: string): string {
  if (stopCount < QUEST_STOPS_MIN) return `Add at least ${QUEST_STOPS_MIN} stops to publish.`;
  if (!title.trim()) return "Give your quest a name.";
  return `Ready: ${stopCount} stops, level ${questLevel(stopCount)}.`;
}

// -- Conversions ---------------------------------------------------------------

/** The route as API input. Stops already on the quest keep their time and own tip. */
export function routeInput(stopIds: string[], existing: QuestStopView[] = []): QuestStopInput[] {
  return stopIds.map((stopId) => {
    const kept = existing.find((qs) => qs.stop.id === stopId);
    if (!kept) return { stopId, estTimeText: DEFAULT_EST_TIME };
    // The view's tip falls back to the stop's; only send a quest-specific one.
    return { stopId, estTimeText: kept.estTimeText, tip: kept.tip !== kept.stop.tip ? kept.tip : null };
  });
}

const DEFAULT_DURATION = "Flexible";
const defaultPlan = (stopCount: number, category: Category) =>
  `A ${stopCount}-stop ${CATEGORIES[category].label.toLowerCase()} quest across Lagos.`;

/** Validated form values plus the route, as the API's create (and edit) body. */
export function toQuestInput(values: QuestFormValues, stops: QuestStopInput[]): CreateQuestInput {
  return {
    title: values.title.trim(),
    // Blank fields get the prototype's publish() defaults, so cards never show empty pills.
    description: values.description.trim() || defaultPlan(stops.length, values.category),
    category: values.category,
    scheduledAt: values.selfPaced ? null : new Date(values.scheduledAt).toISOString(),
    cap: values.selfPaced ? null : Number(values.cap),
    budget: values.budget,
    durationText: values.duration.trim() || DEFAULT_DURATION,
    whatsappUrl: values.whatsappUrl.trim() || null,
    visibility: values.visibility,
    stops,
  };
}

/** The draft's route as API input: copied stops keep their time and tip; new ones get the default. */
export function draftRouteInput(stopIds: string[], routeStops: QuestStopInput[]): QuestStopInput[] {
  return stopIds.map(
    (stopId) =>
      routeStops.find((s) => s.stopId === stopId) ?? { stopId, estTimeText: DEFAULT_EST_TIME },
  );
}

/**
 * Prefill for Edit and Run it back. Filled-in defaults show as blank, so they
 * follow the new route. Lists don't carry the WhatsApp link, so it's optional.
 */
export function fromQuest(quest: QuestListItem & { whatsappUrl?: string | null }): QuestFormValues {
  const blankIf = (value: string, fallback: string) => (value === fallback ? "" : value);
  return {
    title: quest.title,
    description: blankIf(quest.description, defaultPlan(quest.stops.length, quest.category)),
    category: quest.category,
    scheduledAt: quest.scheduledAt ? toLocalInput(new Date(quest.scheduledAt)) : "",
    selfPaced: quest.scheduledAt === null,
    cap: String(quest.cap ?? DEFAULT_CAP),
    budget: quest.budget,
    duration: blankIf(quest.durationText, DEFAULT_DURATION),
    whatsappUrl: quest.whatsappUrl ?? "",
    visibility: quest.visibility,
  };
}

/** The saved draft as form values. */
export function fromDraft(draft: CreateDraftFields): QuestFormValues {
  return {
    title: draft.title,
    description: draft.description,
    category: draft.category,
    scheduledAt: draft.scheduledAt,
    selfPaced: draft.selfPaced,
    cap: String(draft.cap ?? DEFAULT_CAP),
    budget: draft.budget,
    duration: draft.duration,
    whatsappUrl: draft.whatsappUrl,
    visibility: draft.visibility,
  };
}

/** Form values as draft fields, saved on every change. */
export function toDraft(values: QuestFormValues): DraftDetails {
  const cap = Number.parseInt(values.cap, 10);
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    scheduledAt: values.scheduledAt,
    selfPaced: values.selfPaced,
    cap: Number.isNaN(cap) ? null : cap,
    budget: values.budget,
    duration: values.duration,
    whatsappUrl: values.whatsappUrl,
    visibility: values.visibility,
  };
}
