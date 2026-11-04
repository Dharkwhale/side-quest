// Zod schemas for every request body, shared by the forms and the adapters
// (PRD: "same schemas as the API"). Objects strip unknown keys, so a client
// can never set protected fields such as level, creatorId or discoveredBy.

import { z } from "zod";
import { CATEGORIES, type Category } from "@/lib/tokens";
import {
  QUEST_BUDGETS,
  QUEST_VISIBILITIES,
  REJECT_REASONS,
  type ApproveSuggestionInput,
  type CheckInInput,
  type CreateQuestInput,
  type CreateSuggestionInput,
  type JoinQuestInput,
  type QuestsFilter,
  type RejectReason,
  type UpdateQuestInput,
  type UpsertAreaInput,
  type UpsertRegionInput,
  type UpsertStopInput,
} from "./types";

export const QUEST_TITLE_MAX = 40;
export const QUEST_DESCRIPTION_MAX = 160;
/** Duration is short free text, e.g. "4 hrs". */
export const QUEST_SHORT_TEXT_MAX = 30;
export const QUEST_STOPS_MIN = 2;
export const QUEST_STOPS_MAX = 6;
export const QUEST_CAP_MIN = 2;
export const QUEST_CAP_MAX = 30;
/** XP for one verified check-in (PRD points table). */
export const CHECK_IN_XP = 20;
/** QP paid to the suggester when their stop is approved (PRD points table). */
export const SUGGESTION_QP = 50;
/** Pending suggestions a player may have at once. */
export const MAX_PENDING_SUGGESTIONS = 5;
export const SUGGESTION_NAME_MIN = 3;
export const SUGGESTION_NAME_MAX = 40;
export const SUGGESTION_REASON_MIN = 10;
export const SUGGESTION_REASON_MAX = 140;
/** Stop fields an admin edits (approve and upsert). */
export const STOP_NAME_MIN = 2;
export const STOP_NAME_MAX = 60;
export const STOP_TIP_MAX = 140;
export const PARTNER_PERK_MAX = 80;
export const LAT_RANGE = [-90, 90] as const;
export const LNG_RANGE = [-180, 180] as const;
export const WHATSAPP_URL_PATTERN = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]+$/;

const categoryIds = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const categorySchema = z.enum(categoryIds);

const isoDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Must be a date");

const latitude = z.number().min(LAT_RANGE[0]).max(LAT_RANGE[1]);
const longitude = z.number().min(LNG_RANGE[0]).max(LNG_RANGE[1]);

export const questsFilterSchema = z.object({
  category: categorySchema.optional(),
}) satisfies z.ZodType<QuestsFilter>;

const questStopSchema = z.object({
  stopId: z.string().min(1),
  estTimeText: z.string().trim().max(20),
  tip: z.string().trim().max(140).nullable().optional(),
});

const questFields = {
  title: z.string().trim().min(1, "Give the quest a name").max(QUEST_TITLE_MAX),
  description: z.string().trim().max(QUEST_DESCRIPTION_MAX),
  category: categorySchema,
  scheduledAt: isoDate.nullable(),
  cap: z.number().int().min(QUEST_CAP_MIN).max(QUEST_CAP_MAX).nullable(),
  budget: z.enum(QUEST_BUDGETS),
  durationText: z.string().trim().max(QUEST_SHORT_TEXT_MAX),
  whatsappUrl: z
    .string()
    .trim()
    .regex(WHATSAPP_URL_PATTERN, "Use a chat.whatsapp.com invite link")
    .nullable(),
  visibility: z.enum(QUEST_VISIBILITIES),
  stops: z
    .array(questStopSchema)
    .min(QUEST_STOPS_MIN, `Pick at least ${QUEST_STOPS_MIN} stops`)
    .max(QUEST_STOPS_MAX, `Pick at most ${QUEST_STOPS_MAX} stops`)
    .refine(
      (stops) => new Set(stops.map((s) => s.stopId)).size === stops.length,
      "Each stop can appear only once",
    ),
};

export const createQuestSchema = z.object({
  ...questFields,
  basedOnQuestId: z.string().min(1).nullable().optional(),
}) satisfies z.ZodType<CreateQuestInput>;

export const updateQuestSchema = z
  .object(questFields)
  .partial() satisfies z.ZodType<UpdateQuestInput>;

export const joinQuestSchema = z.object({
  waitlist: z.boolean().optional(),
}) satisfies z.ZodType<JoinQuestInput>;

export const checkInSchema = z
  .object({
    stopId: z.string().min(1),
    lat: latitude.nullable(),
    lng: longitude.nullable(),
    accuracy: z.number().min(0).nullable(),
    unverified: z.boolean().optional(),
  })
  .refine(
    (input) =>
      input.unverified === true ||
      (input.lat !== null && input.lng !== null && input.accuracy !== null),
    "Location is required unless the check-in is unverified",
  ) satisfies z.ZodType<CheckInInput>;

export const createSuggestionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(SUGGESTION_NAME_MIN, "Enter the place name")
    .max(SUGGESTION_NAME_MAX, `At most ${SUGGESTION_NAME_MAX} characters`),
  areaId: z.string().min(1, "Pick an area"),
  category: categorySchema,
  reason: z
    .string()
    .trim()
    .min(SUGGESTION_REASON_MIN, `At least ${SUGGESTION_REASON_MIN} characters`)
    .max(SUGGESTION_REASON_MAX, `At most ${SUGGESTION_REASON_MAX} characters`),
  hasVisited: z.boolean(),
}) satisfies z.ZodType<CreateSuggestionInput>;

export const approveSuggestionSchema = z.object({
  lat: latitude,
  lng: longitude,
  icon: z.string().trim().min(1, "Pick an icon"),
  name: z.string().trim().min(STOP_NAME_MIN).max(STOP_NAME_MAX).optional(),
  tip: z.string().trim().min(1).max(STOP_TIP_MAX).optional(),
}) satisfies z.ZodType<ApproveSuggestionInput>;

export const rejectReasonSchema = z.enum(REJECT_REASONS) satisfies z.ZodType<RejectReason>;

/** Admin stop GPS gates — whole metres; null means API default. */
export const CHECK_IN_RADIUS_MIN = 50;
export const CHECK_IN_RADIUS_MAX = 1000;
export const MAX_ACCURACY_MIN = 20;
export const MAX_ACCURACY_MAX = 1000;

export const upsertStopSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(STOP_NAME_MIN).max(STOP_NAME_MAX),
  areaId: z.string().min(1),
  category: categorySchema,
  icon: z.string().trim().min(1),
  tip: z.string().trim().min(1).max(STOP_TIP_MAX),
  lat: latitude,
  lng: longitude,
  status: z.enum(["live", "archived"]),
  isPartner: z.boolean(),
  partnerPerk: z.string().trim().max(PARTNER_PERK_MAX).nullable(),
  checkInRadiusM: z
    .number()
    .int()
    .min(CHECK_IN_RADIUS_MIN)
    .max(CHECK_IN_RADIUS_MAX)
    .nullable(),
  maxAccuracyM: z.number().int().min(MAX_ACCURACY_MIN).max(MAX_ACCURACY_MAX).nullable(),
}) satisfies z.ZodType<UpsertStopInput>;

export const AREA_NAME_MIN = 2;
export const AREA_NAME_MAX = 60;
export const REGION_NAME_MIN = 2;
export const REGION_NAME_MAX = 60;
export const REGION_ICON_MAX = 16;
export const REGION_CITY_MAX = 60;
export const PLACE_SORT_MIN = 1;
export const PLACE_SORT_MAX = 1000;

export const upsertAreaSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z
    .string()
    .trim()
    .min(AREA_NAME_MIN, "Name the area")
    .max(AREA_NAME_MAX),
  regionApiId: z.number().int().positive(),
  sortOrder: z.number().int().min(PLACE_SORT_MIN).max(PLACE_SORT_MAX).optional(),
}) satisfies z.ZodType<UpsertAreaInput>;

export const upsertRegionSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z
    .string()
    .trim()
    .min(REGION_NAME_MIN, "Name the region")
    .max(REGION_NAME_MAX),
  icon: z.string().trim().min(1, "Pick an icon").max(REGION_ICON_MAX),
  city: z
    .string()
    .trim()
    .min(REGION_NAME_MIN, "Name the city")
    .max(REGION_CITY_MAX),
  sortOrder: z.number().int().min(PLACE_SORT_MIN).max(PLACE_SORT_MAX).optional(),
}) satisfies z.ZodType<UpsertRegionInput>;
