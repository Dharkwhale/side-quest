// Design tokens for the player app, copied from docs/prototype.html.
// CSS colour variables live in src/app/globals.css; these are the values
// that code needs (category colours, map decorations, regions, icons).

/** Working name. Every UI string, metadata field and manifest reads this. */
export const APP_NAME = "Side Quest";

type CategoryToken = {
  label: string;
  icon: string;
  /** Main colour of nodes, chips and badges. */
  fill: string;
  /** Darker inset and hard-shadow colour. */
  shadow: string;
};

export const CATEGORIES = {
  food: { label: "Food", icon: "🍜", fill: "#FF6B5B", shadow: "#C9412F" },
  art: { label: "Art & culture", icon: "🎨", fill: "#9B5DE5", shadow: "#6B34B0" },
  beach: { label: "Beach", icon: "🏖️", fill: "#22B8EA", shadow: "#0E86B0" },
  adventure: { label: "Adventure", icon: "🌿", fill: "#3BBF5A", shadow: "#23873C" },
  photo: { label: "Photography", icon: "📸", fill: "#FF9F1C", shadow: "#C46F00" },
  budget: { label: "Budget", icon: "🪙", fill: "#E9A800", shadow: "#A87500" },
  date: { label: "Date & friends", icon: "💞", fill: "#FF5DA2", shadow: "#C42F72" },
  random: { label: "Random", icon: "🎲", fill: "#00BFA6", shadow: "#008573" },
} as const satisfies Record<string, CategoryToken>;

export type Category = keyof typeof CATEGORIES;

/** Emoji scattered beside each category's map road. */
export const DECORATIONS = {
  food: ["🌶️", "🍗", "🥥", "🚌"],
  art: ["🪘", "🖌️", "🎭", "🌴"],
  beach: ["🌊", "🐚", "⛵", "🌴"],
  adventure: ["🌳", "🦜", "🍃", "🐒"],
  photo: ["🌇", "🏙️", "🌴", "🚕"],
  budget: ["🛺", "🧵", "🌴", "🚌"],
  date: ["✨", "🌙", "🌴", "🎶"],
  random: ["🚌", "🎲", "🛺", "🎶"],
} as const satisfies Record<Category, readonly string[]>;

type RegionToken = {
  id: string;
  name: string;
  icon: string;
  /** Areas in display order. */
  areas: readonly string[];
};

/** Lagos regions in quest-map order. */
export const REGIONS = [
  {
    id: "main",
    name: "Mainland",
    icon: "🚌",
    areas: [
      "Ikorodu",
      "Oshodi",
      "Ikeja",
      "Ikeja GRA",
      "Agidingbi",
      "Maryland",
      "Gbagada",
      "Yaba",
      "Ebute Metta",
      "Surulere",
      "Apapa",
      "Festac",
      "Badagry",
    ],
  },
  {
    id: "island",
    name: "Lagos Island",
    icon: "🏛️",
    areas: ["Lagos Island", "Marina", "Onikan"],
  },
  {
    id: "ikoyi",
    name: "Ikoyi, VI and the harbour",
    icon: "⛴️",
    areas: ["Ikoyi", "Victoria Island", "Lagos Harbour"],
  },
  {
    id: "lekki",
    name: "Lekki and beyond",
    icon: "🌴",
    areas: ["Lekki", "Oniru", "Ajah", "Lekki-Epe Expressway", "Bogije", "Epe"],
  },
  // Names match the live API so regionIdFromName maps quests/stops correctly.
  {
    id: "ibadan-north",
    name: "Ibadan North",
    icon: "🎓",
    areas: ["Bodija", "UI", "UI and Agbowo", "Agodi", "Samonda", "IITA", "Ring Road"],
  },
  {
    id: "old-ibadan",
    name: "Old Ibadan",
    icon: "🏺",
    areas: ["Dugbe", "Mapo", "Oja'ba", "Adamasingba", "Challenge"],
  },
] as const satisfies readonly RegionToken[];

export type RegionId = (typeof REGIONS)[number]["id"];

/** Cities the player can filter by. */
export const CITIES = {
  lagos: { label: "Lagos", icon: "🌆" },
  ibadan: { label: "Ibadan", icon: "🌳" },
} as const;

export type CityId = keyof typeof CITIES;

/** Which regions belong to each city — filters map through this, not a free string. */
export const CITY_REGIONS = {
  lagos: ["main", "island", "ikoyi", "lekki"],
  ibadan: ["ibadan-north", "old-ibadan"],
} as const satisfies Record<CityId, readonly RegionId[]>;

export function cityForRegionId(regionId: RegionId): CityId {
  for (const city of Object.keys(CITY_REGIONS) as CityId[]) {
    if ((CITY_REGIONS[city] as readonly string[]).includes(regionId)) return city;
  }
  return "lagos";
}

/** Discover “when” presets (design-first; wired to scheduledAt client-side). */
export const WHEN_PRESETS = {
  any: { label: "Any time" },
  today: { label: "Today" },
  week: { label: "This week" },
  weekend: { label: "Weekend" },
  self_paced: { label: "Self-paced" },
} as const;

export type WhenId = keyof typeof WHEN_PRESETS;

/** Stable id for an area name: "Ebute Metta" → "ebute-metta". */
export function areaId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The display name for an area id, or "" for an unknown id. */
export function areaName(id: string): string {
  for (const region of REGIONS) {
    const name = region.areas.find((a) => areaId(a) === id);
    if (name) return name;
  }
  return "";
}

/** Icons an admin can pick for a stop. */
export const STOP_ICONS = [
  "📍", "🍲", "🍢", "🛒", "🎨", "🏛️", "🌳", "🏖️",
  "🌅", "🎶", "📸", "⛪", "🎳", "🍹", "☕", "📚",
] as const;

/** Confetti piece colours (canvas can't read CSS variables). Gold is --gold. */
export const CONFETTI_COLOURS = [
  CATEGORIES.food.fill,
  "#FFC93C",
  CATEGORIES.adventure.fill,
  CATEGORIES.beach.fill,
  CATEGORIES.art.fill,
  CATEGORIES.date.fill,
] as const;

/** Background of each player face circle on the quest page, in order. */
export const FACE_COLOURS = [
  CATEGORIES.food.fill,
  CATEGORIES.art.fill,
  CATEGORIES.beach.fill,
  CATEGORIES.adventure.fill,
  CATEGORIES.photo.fill,
] as const;

/** Browser theme colour: the top of the sky in each scheme. */
export const THEME_COLOR = { light: "#7ED6FF", dark: "#1B1240" } as const;
