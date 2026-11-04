// The stop editor's form: values, validation and the API bodies it builds.
// Pure, so it's tested without rendering.

import { z } from "zod";
import {
  categorySchema,
  CHECK_IN_RADIUS_MAX,
  CHECK_IN_RADIUS_MIN,
  LAT_RANGE,
  LNG_RANGE,
  MAX_ACCURACY_MAX,
  MAX_ACCURACY_MIN,
  PARTNER_PERK_MAX,
  STOP_NAME_MAX,
  STOP_NAME_MIN,
  STOP_TIP_MAX,
} from "@/lib/api/schemas";
import type {
  AdminSuggestionView,
  ApproveSuggestionInput,
  Stop,
  UpsertStopInput,
} from "@/lib/api/types";
import { STOP_ICONS, type Category } from "@/lib/tokens";

/** A sensible first icon for each category; the admin can change it. */
export const CATEGORY_STOP_ICON: Record<Category, (typeof STOP_ICONS)[number]> = {
  food: "🍲",
  art: "🎨",
  beach: "🏖️",
  adventure: "🌳",
  photo: "📸",
  budget: "🛒",
  date: "🍹",
  random: "📍",
};

const DECIMAL = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const PAIR = String.raw`${DECIMAL}\s*,\s*${DECIMAL}`;
/** google.com/maps/place/…/@6.4281,3.4219,17z */
const AT_PATTERN = new RegExp(`@${PAIR}`);
/** maps.google.com/?q=6.4281,3.4219 (and &q=, or query= in api=1 links) */
const QUERY_PATTERN = new RegExp(`[?&](?:q|query)=${PAIR}`);

function inRange(value: number, [min, max]: readonly [number, number]): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

/**
 * Coordinates from a pasted Google Maps link: "@lat,lng" in the path, or a
 * "q=lat,lng" query. Returns null when there are none or they're out of range.
 */
export function parseMapsLink(text: string): { lat: number; lng: number } | null {
  let decoded = text.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // A stray % isn't worth failing over; match the raw text.
  }
  const match = decoded.match(QUERY_PATTERN) ?? decoded.match(AT_PATTERN);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!inRange(lat, LAT_RANGE) || !inRange(lng, LNG_RANGE)) return null;
  return { lat, lng };
}

/** A coordinate typed as text: required, numeric and in range. */
function coordinate(label: string, [min, max]: readonly [number, number]) {
  return z
    .string()
    .trim()
    .min(1, `Add the ${label}`)
    .transform(Number)
    .pipe(
      z
        .number({ error: `The ${label} must be a number` })
        .min(min, `The ${label} must be between ${min} and ${max}`)
        .max(max, `The ${label} must be between ${min} and ${max}`),
    );
}

/** Optional whole metres as form text; empty → null (API default / reset). */
function optionalMetres(label: string, min: number, max: number) {
  return z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((value, ctx): number | null => {
      if (value === "" || value == null) return null;
      const n = typeof value === "number" ? value : Number(String(value).trim());
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        ctx.addIssue({ code: "custom", message: `${label} must be a whole number` });
        return z.NEVER;
      }
      if (n < min || n > max) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be between ${min} and ${max}`,
        });
        return z.NEVER;
      }
      return n;
    });
}

export const stopFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(STOP_NAME_MIN, "Give the stop a name")
      .max(STOP_NAME_MAX, `Keep it under ${STOP_NAME_MAX} characters`),
    areaId: z.string().min(1, "Choose an area"),
    category: categorySchema,
    icon: z.string().min(1, "Pick an icon"),
    tip: z
      .string()
      .trim()
      .min(1, "Add a tip players will see")
      .max(STOP_TIP_MAX, `Keep it under ${STOP_TIP_MAX} characters`),
    lat: coordinate("latitude", LAT_RANGE),
    lng: coordinate("longitude", LNG_RANGE),
    checkInRadiusM: optionalMetres("Check-in radius", CHECK_IN_RADIUS_MIN, CHECK_IN_RADIUS_MAX),
    maxAccuracyM: optionalMetres("Max GPS accuracy", MAX_ACCURACY_MIN, MAX_ACCURACY_MAX),
    isPartner: z.boolean(),
    partnerPerk: z.string().trim().max(PARTNER_PERK_MAX, `Keep it under ${PARTNER_PERK_MAX} characters`),
  })
  .superRefine((values, ctx) => {
    if (values.isPartner && values.partnerPerk === "") {
      ctx.addIssue({ code: "custom", path: ["partnerPerk"], message: "Add the partner perk" });
    }
  });

export type StopFormInput = z.input<typeof stopFormSchema>;
export type StopFormOutput = z.output<typeof stopFormSchema>;

function metresField(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

/** Approve: the suggestion's name, area and category, its reason as the tip. */
export function fromSuggestion(suggestion: AdminSuggestionView): StopFormInput {
  return {
    name: suggestion.name,
    areaId: suggestion.areaId,
    category: suggestion.category,
    icon: CATEGORY_STOP_ICON[suggestion.category],
    tip: suggestion.reason,
    lat: "",
    lng: "",
    checkInRadiusM: "",
    maxAccuracyM: "",
    isPartner: false,
    partnerPerk: "",
  };
}

export function fromStop(stop: Stop): StopFormInput {
  return {
    name: stop.name,
    areaId: stop.areaId,
    category: stop.category,
    icon: stop.icon,
    tip: stop.tip,
    lat: String(stop.lat),
    lng: String(stop.lng),
    checkInRadiusM: metresField(stop.checkInRadiusM),
    maxAccuracyM: metresField(stop.maxAccuracyM),
    isPartner: stop.isPartner,
    partnerPerk: stop.partnerPerk ?? "",
  };
}

export function emptyStop(): StopFormInput {
  return {
    name: "",
    areaId: "",
    category: "food",
    icon: CATEGORY_STOP_ICON.food,
    tip: "",
    lat: "",
    lng: "",
    checkInRadiusM: "",
    maxAccuracyM: "",
    isPartner: false,
    partnerPerk: "",
  };
}

/** POST /api/admin/suggestions/:id/approve. Area and category come from the suggestion. */
export function toApproveInput(values: StopFormOutput): ApproveSuggestionInput {
  return { lat: values.lat, lng: values.lng, icon: values.icon, name: values.name, tip: values.tip };
}

/** POST / PATCH /api/admin/stops. Editing keeps the stop's status. */
export function toUpsertInput(values: StopFormOutput, existing?: Stop): UpsertStopInput {
  return {
    ...(existing ? { id: existing.id } : {}),
    name: values.name,
    areaId: values.areaId,
    category: values.category,
    icon: values.icon,
    tip: values.tip,
    lat: values.lat,
    lng: values.lng,
    status: existing?.status ?? "live",
    isPartner: values.isPartner,
    partnerPerk: values.isPartner ? values.partnerPerk : null,
    checkInRadiusM: values.checkInRadiusM,
    maxAccuracyM: values.maxAccuracyM,
  };
}

/** The same stop with only the given fields changed, for row actions. */
export function stopPatch(stop: Stop, changes: Partial<UpsertStopInput>): UpsertStopInput {
  return {
    id: stop.id,
    name: stop.name,
    areaId: stop.areaId,
    category: stop.category,
    icon: stop.icon,
    tip: stop.tip,
    lat: stop.lat,
    lng: stop.lng,
    status: stop.status,
    isPartner: stop.isPartner,
    partnerPerk: stop.partnerPerk,
    checkInRadiusM: stop.checkInRadiusM,
    maxAccuracyM: stop.maxAccuracyM,
    ...changes,
  };
}
