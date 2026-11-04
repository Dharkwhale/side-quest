// Mock seed data, converted from docs/prototype.html (BASE_QUESTS, REGIONS,
// SEED_SUGGESTIONS). Only src/lib/api/mock may import this file.
//
// Dates are relative to the moment of seeding, so quests stay visible and
// testable whenever the app is opened.

import { CITIES, REGIONS, areaId, cityForRegionId, type Category } from "@/lib/tokens";
import { SUGGESTION_QP } from "../schemas";
import type {
  Area,
  CheckIn,
  PointsEntry,
  Quest,
  QuestPlayer,
  QuestBudget,
  QuestStop,
  QuestVisibility,
  Region,
  RejectReason,
  Stop,
  StopSuggestion,
} from "../types";
import type { MockDb, MockUser } from "./db";

export const CURRENT_USER_ID = "u-you";

const DEMO_WHATSAPP_URL = "https://chat.whatsapp.com/side-quest-demo";

/** Approximate area centres. TODO: verify coordinates. */
const AREA_CENTRES: Record<string, [lat: number, lng: number]> = {
  Ikorodu: [6.6194, 3.5105],
  Oshodi: [6.555, 3.343],
  Ikeja: [6.6018, 3.3515],
  "Ikeja GRA": [6.578, 3.355],
  Agidingbi: [6.6036, 3.3586],
  Maryland: [6.57, 3.367],
  Gbagada: [6.555, 3.39],
  Yaba: [6.5095, 3.3711],
  "Ebute Metta": [6.49, 3.38],
  Surulere: [6.5, 3.355],
  Apapa: [6.4489, 3.359],
  Festac: [6.466, 3.283],
  Badagry: [6.415, 2.881],
  "Lagos Island": [6.455, 3.394],
  Marina: [6.451, 3.39],
  Onikan: [6.446, 3.404],
  Ikoyi: [6.453, 3.435],
  "Victoria Island": [6.428, 3.421],
  "Lagos Harbour": [6.4, 3.4],
  Lekki: [6.4474, 3.4723],
  Oniru: [6.435, 3.45],
  Ajah: [6.467, 3.57],
  "Lekki-Epe Expressway": [6.46, 3.55],
  Bogije: [6.48, 3.65],
  Epe: [6.584, 3.983],
  Bodija: [7.435, 3.915],
  UI: [7.444, 3.9],
  "Ring Road": [7.377, 3.947],
  Dugbe: [7.387, 3.89],
  Challenge: [7.36, 3.88],
};

type SeedUser = Omit<MockUser, "email" | "role" | "createdAt">;

const USERS: SeedUser[] = [
  { id: CURRENT_USER_ID, name: "You", handle: "you", avatarEmoji: "🦊" },
  // Quest creators.
  { id: "u-chidera", name: "Chidera", handle: "chidera_eats", avatarEmoji: "🍜" },
  { id: "u-tolu", name: "Tolu", handle: "tolu.wanders", avatarEmoji: "🎨" },
  { id: "u-bayo", name: "Bayo", handle: "bayo.boats", avatarEmoji: "⛵" },
  { id: "u-ifeoma", name: "Ifeoma", handle: "ifeoma.outdoors", avatarEmoji: "🌿" },
  { id: "u-damilola", name: "Damilola", handle: "dami.frames", avatarEmoji: "📸" },
  { id: "u-seyi", name: "Seyi", handle: "seyi.spends.small", avatarEmoji: "🪙" },
  { id: "u-kemitunde", name: "Kemi & Tunde", handle: "kemiandtunde", avatarEmoji: "💞" },
  { id: "u-wale", name: "Wale", handle: "wale.random", avatarEmoji: "🎲" },
  // Suggesters from SEED_SUGGESTIONS.
  { id: "u-tunde", name: "Tunde", handle: "tunde", avatarEmoji: "🎷" },
  { id: "u-amaka", name: "Amaka", handle: "amaka.travels", avatarEmoji: "🧳" },
  { id: "u-kunle", name: "Kunle", handle: "kunle", avatarEmoji: "🥁" },
  { id: "u-chuks", name: "Chuks", handle: "chuks", avatarEmoji: "🍛" },
  // Extra players, so player counts can match the prototype.
  { id: "u-ngozi", name: "Ngozi", handle: "ngozi", avatarEmoji: "🌻" },
  { id: "u-emeka", name: "Emeka", handle: "emeka", avatarEmoji: "🦁" },
  { id: "u-funke", name: "Funke", handle: "funke", avatarEmoji: "🌸" },
  { id: "u-obinna", name: "Obinna", handle: "obinna", avatarEmoji: "🐢" },
  { id: "u-zainab", name: "Zainab", handle: "zainab", avatarEmoji: "🌙" },
  { id: "u-musa", name: "Musa", handle: "musa", avatarEmoji: "🚲" },
];

type SeedStop = {
  name: string;
  area: string;
  icon: string;
  time: string;
  tip: string;
  /** Archived since the quest ran, so Run it back leaves it out. */
  archived?: true;
};

type SeedQuest = {
  key: string;
  category: Category;
  title: string;
  level: number;
  creatorId: string;
  description: string;
  durationText: string;
  budget: QuestBudget;
  /** Players with status joined, creator included. */
  joined: number;
  cap: number | null;
  /** [days from today, hour, minute], or null for self-paced. */
  when: [days: number, hour: number, minute: number] | null;
  whatsapp: boolean;
  /** Public unless set. */
  visibility?: QuestVisibility;
  /**
   * Someone else's quest that You joined (counted in `joined`), and finished
   * this many days ago if set: verified check-ins at every stop.
   */
  you?: { completedDaysAgo: number | null };
  stops: SeedStop[];
};

const QUESTS: SeedQuest[] = [
  {
    key: "food",
    category: "food",
    title: "The Lagos food run",
    level: 4,
    creatorId: "u-chidera",
    description:
      "Four stops, four parts of the city, one very full stomach. We eat our way from the mainland to the island.",
    durationText: "5–6 hrs",
    // Was "₦12k–₦20k".
    budget: "15k_30k",
    joined: 3,
    cap: 6,
    when: [0, 10, 0],
    whatsapp: true,
    stops: [
      { name: "Tejuosho Market", area: "Yaba", icon: "🛒", time: "45 min", tip: "Warm up with puff-puff and zobo from the stalls near the entrance." },
      { name: "Amala Shitta", area: "Surulere", icon: "🍲", time: "1 hr", tip: "Amala, ewedu and gbegiri. Get there before 1pm or the queue wins." },
      { name: "Glover Court Suya", area: "Ikoyi", icon: "🍢", time: "45 min", tip: "Order the mixed suya and ask for extra yaji on the side." },
      { name: "Yellow Chilli", area: "Victoria Island", icon: "🍛", time: "1.5 hrs", tip: "Finish with the seafood okra or the jollof." },
    ],
  },
  {
    key: "art",
    category: "art",
    title: "Art & culture day",
    level: 3,
    creatorId: "u-tolu",
    description:
      "A slow day through galleries, history and a live stage play. Wear comfortable shoes.",
    durationText: "6 hrs",
    // Was "₦6k–₦15k".
    budget: "5k_15k",
    joined: 9,
    cap: 12,
    when: [2, 11, 0],
    whatsapp: false,
    stops: [
      { name: "Nike Art Gallery", area: "Lekki", icon: "🖼️", time: "1.5 hrs", tip: "Five floors of Nigerian art. Start at the top and work your way down." },
      { name: "John Randle Centre", area: "Onikan", icon: "🏛️", time: "1 hr", tip: "Yoruba history, language and culture under one roof." },
      { name: "Freedom Park", area: "Lagos Island", icon: "🌳", time: "1.5 hrs", tip: "A former colonial prison turned into a park for art and live music." },
      { name: "Terra Kulture", area: "Victoria Island", icon: "🎭", time: "2 hrs", tip: "Catch the evening play, then dinner at the restaurant." },
    ],
  },
  {
    key: "beach",
    category: "beach",
    title: "Island hopping",
    level: 5,
    creatorId: "u-bayo",
    description:
      "Boat out of Ikoyi, swim at Tarkwa, walk to the lighthouse and come back for sunset.",
    durationText: "7–8 hrs",
    // Was "₦15k–₦30k".
    budget: "15k_30k",
    joined: 5,
    cap: 8,
    when: [7, 8, 30],
    whatsapp: true,
    stops: [
      { name: "Five Cowries Terminal", area: "Ikoyi", icon: "⛴️", time: "30 min", tip: "Meet at the jetty. Boats fill up fast after 9am." },
      { name: "Tarkwa Bay", area: "Lagos Harbour", icon: "🏝️", time: "2.5 hrs", tip: "Sheltered water, good for a proper swim." },
      { name: "Lighthouse Beach", area: "Lagos Harbour", icon: "🗼", time: "1.5 hrs", tip: "Walk the shoreline toward the old lighthouse. Bring water." },
      { name: "Landmark Beach", area: "Oniru", icon: "🌅", time: "2 hrs", tip: "Back on land for sunset and grilled fish." },
    ],
  },
  {
    key: "adv",
    category: "adventure",
    title: "Into the green",
    level: 6,
    creatorId: "u-ifeoma",
    description:
      "The canopy walkway, forest trails and go-karts. The hardest quest on the board this month.",
    durationText: "6–7 hrs",
    // Was "₦10k–₦25k".
    budget: "15k_30k",
    joined: 4,
    cap: 10,
    when: [14, 9, 0],
    whatsapp: false,
    stops: [
      { name: "Lekki Conservation Centre", area: "Lekki", icon: "🌉", time: "2 hrs", tip: "The canopy walkway sways. Go early before the sun gets serious." },
      { name: "Lufasi Nature Park", area: "Lekki-Epe Expressway", icon: "🦋", time: "2 hrs", tip: "Shaded trails and a picnic under the trees." },
      { name: "Omu Resort", area: "Bogije", icon: "🏎️", time: "2.5 hrs", tip: "Go-karts, animals and a pool to finish the day." },
    ],
  },
  {
    key: "photo",
    category: "photo",
    title: "Golden hour walk",
    level: 2,
    creatorId: "u-damilola",
    description:
      "Old Lagos textures by afternoon, skyline by evening. Any camera works, phones included.",
    durationText: "4 hrs",
    // Was "₦3k–₦8k".
    budget: "5k_15k",
    joined: 14,
    cap: null,
    when: null,
    whatsapp: false,
    stops: [
      { name: "Jaekel House", area: "Ebute Metta", icon: "🏚️", time: "45 min", tip: "Restored colonial railway house. Great light through the verandah." },
      { name: "Cathedral Church of Christ", area: "Marina", icon: "⛪", time: "45 min", tip: "Shoot the arches with the afternoon sun behind you." },
      { name: "Tafawa Balewa Square", area: "Lagos Island", icon: "🐎", time: "45 min", tip: "The horse statues at the gate make a strong frame." },
      { name: "Lekki-Ikoyi Link Bridge", area: "Lekki", icon: "🌉", time: "1 hr", tip: "Stay until the bridge lights come on." },
    ],
  },
  {
    key: "budget",
    category: "budget",
    title: "Island on ₦5k",
    level: 1,
    creatorId: "u-seyi",
    description: "A full afternoon on Lagos Island without breaking ₦5k.",
    durationText: "4 hrs",
    // Was "₦3k–₦5k".
    budget: "under_5k",
    joined: 6,
    cap: 15,
    when: [3, 12, 0],
    whatsapp: false,
    stops: [
      { name: "Balogun Market", area: "Lagos Island", icon: "🧵", time: "1.5 hrs", tip: "Haggle for one piece of ankara. Target spend: ₦1.5k." },
      { name: "Tinubu Square", area: "Lagos Island", icon: "⛲", time: "30 min", tip: "Read the history around the square. Costs nothing." },
      { name: "Freedom Park", area: "Lagos Island", icon: "🎶", time: "1.5 hrs", tip: "Sit by the amphitheatre and people-watch until evening." },
    ],
  },
  {
    key: "date",
    category: "date",
    title: "Date night, sorted",
    level: 3,
    creatorId: "u-kemitunde",
    description:
      "Bowling, beach drinks and a night walk across the bridge. Made for two couples, works for one.",
    durationText: "5 hrs",
    // Was "₦25k–₦45k".
    budget: "over_30k",
    // Full on purpose, so Join waitlist can be tried on seed data.
    joined: 4,
    cap: 4,
    when: [6, 16, 0],
    whatsapp: false,
    stops: [
      { name: "Rufus & Bee", area: "Oniru", icon: "🎳", time: "2 hrs", tip: "Bowling and arcade games. Loser pays for dinner." },
      { name: "The Good Beach", area: "Oniru", icon: "🍹", time: "2 hrs", tip: "Food and mocktails by the water." },
      { name: "Lekki-Ikoyi Link Bridge", area: "Lekki", icon: "🌃", time: "1 hr", tip: "End with a slow walk across the bridge at night." },
    ],
  },
  {
    key: "random",
    category: "random",
    title: "Danfo roulette",
    level: 2,
    creatorId: "u-wale",
    description:
      "We meet at Oshodi and take whichever danfo shows up first toward Ikeja. It ends at the Shrine for Felabration week.",
    durationText: "6 hrs",
    // Was "₦5k–₦15k".
    budget: "5k_15k",
    joined: 11,
    cap: 20,
    when: [5, 17, 0],
    whatsapp: false,
    stops: [
      { name: "Oshodi Interchange", area: "Oshodi", icon: "🚌", time: "30 min", tip: "Meet at the terminal. First danfo that comes, we enter." },
      { name: "Ikeja City Mall", area: "Ikeja", icon: "🍦", time: "1 hr", tip: "Quick food stop before the music." },
      { name: "Kalakuta Republic Museum", area: "Ikeja GRA", icon: "🎷", time: "1 hr", tip: "Fela's former home, now a museum." },
      { name: "New Afrika Shrine", area: "Agidingbi", icon: "🥁", time: "3 hrs", tip: "Live Afrobeat into the night." },
    ],
  },
  // Not in the prototype: a quest by "You" with nobody else on it, so the
  // creator's footer (Invite friends) and later Edit and Delete are testable.
  {
    key: "mine",
    category: "food",
    title: "Mainland snack crawl",
    level: 1,
    creatorId: CURRENT_USER_ID,
    description: "A short, cheap loop through Yaba and Surulere. Snacks first, photos after.",
    durationText: "3 hrs",
    // Was "₦4k–₦8k".
    budget: "5k_15k",
    joined: 1,
    cap: null,
    when: null,
    whatsapp: false,
    stops: [
      { name: "Tejuosho Market", area: "Yaba", icon: "🛒", time: "45 min", tip: "Grab puff-puff to share while you walk the stalls." },
      { name: "Amala Shitta", area: "Surulere", icon: "🍲", time: "1 hr", tip: "One wrap of amala each, then move on." },
      { name: "Jaekel House", area: "Ebute Metta", icon: "🏚️", time: "45 min", tip: "Walk off the food on the old railway grounds." },
    ],
  },
  // Invite only, by You, with nobody else on it yet: it stays off Discover,
  // shows Share invite link, and Edit can still switch it to Public.
  {
    key: "squad",
    category: "beach",
    title: "Birthday beach squad",
    level: 3,
    creatorId: CURRENT_USER_ID,
    description: "Friends only. Boat across, swim at Tarkwa, then sunset at Landmark.",
    durationText: "6 hrs",
    // Was "₦15k–₦25k".
    budget: "15k_30k",
    joined: 1,
    cap: 8,
    when: [4, 9, 0],
    whatsapp: false,
    visibility: "invite_only",
    stops: [
      { name: "Five Cowries Terminal", area: "Ikoyi", icon: "⛴️", time: "30 min", tip: "Meet at the jetty by 9. Cake comes with us." },
      { name: "Tarkwa Bay", area: "Lagos Harbour", icon: "🏝️", time: "3 hrs", tip: "Swim, eat, sing badly." },
      { name: "Landmark Beach", area: "Oniru", icon: "🌅", time: "2 hrs", tip: "Back on land for sunset." },
    ],
  },
  // Past quests for My quests' Past section and Run it back. Yours ran last
  // week and nobody finished it; one of its stops has since been archived.
  {
    key: "jollof",
    category: "food",
    title: "Sunday jollof tour",
    level: 3,
    creatorId: CURRENT_USER_ID,
    description: "Three plates and one gallery, Sunday style.",
    durationText: "4 hrs",
    budget: "5k_15k",
    joined: 3,
    cap: 6,
    when: [-9, 12, 0],
    whatsapp: false,
    stops: [
      { name: "Amala Shitta", area: "Surulere", icon: "🍲", time: "1 hr", tip: "Start with amala and gbegiri before the queue." },
      { name: "Kongi's Harvest Gallery", area: "Lagos Island", icon: "🖼️", time: "45 min", tip: "A slow look at the art between plates.", archived: true },
      { name: "Yellow Chilli", area: "Victoria Island", icon: "🍛", time: "1.5 hrs", tip: "Jollof to finish, as promised." },
    ],
  },
  // Bayo's self-paced loop, which You joined and finished, so a copy shows
  // "Based on Lekki sunset loop by @bayo". It stays on Discover for others.
  {
    key: "sunset",
    category: "beach",
    title: "Lekki sunset loop",
    level: 3,
    creatorId: "u-bayo",
    description: "Three west-facing spots, best between 5 and 7pm.",
    durationText: "4 hrs",
    budget: "15k_30k",
    joined: 5,
    cap: null,
    when: null,
    whatsapp: false,
    you: { completedDaysAgo: 3 },
    stops: [
      { name: "Landmark Beach", area: "Oniru", icon: "🌅", time: "1.5 hrs", tip: "Grab a spot facing west." },
      { name: "The Good Beach", area: "Oniru", icon: "🍹", time: "1.5 hrs", tip: "Mocktails while the sky turns orange." },
      { name: "Lekki-Ikoyi Link Bridge", area: "Lekki", icon: "🌉", time: "1 hr", tip: "Walk it as the lights come on." },
    ],
  },
  // Ibadan — stops span both live Ibadan regions so city filters stay honest.
  {
    key: "ibadan-food",
    category: "food",
    title: "Bodija bite crawl",
    level: 3,
    creatorId: "u-chidera",
    description:
      "Market snacks, campus green, then Dugbe for the finish. An easy intro to eating around Ibadan.",
    durationText: "4–5 hrs",
    budget: "5k_15k",
    joined: 2,
    cap: 8,
    when: [3, 11, 0],
    whatsapp: false,
    stops: [
      {
        name: "Bodija Market",
        area: "Bodija",
        icon: "🛒",
        time: "1 hr",
        tip: "Start with akara and pap from the stalls near the main gate.",
      },
      {
        name: "UI Zoological Garden",
        area: "UI",
        icon: "🦒",
        time: "1.5 hrs",
        tip: "Walk off the snacks under the trees. Soft serve near the exit.",
      },
      {
        name: "Dugbe Clock Tower",
        area: "Dugbe",
        icon: "🕐",
        time: "1 hr",
        tip: "Street food around the tower, then sit with a cold drink.",
      },
    ],
  },
];

/** Partner stops and their perks, so the perk box shows on seed data. */
const PARTNER_PERKS: Record<string, string> = {
  "Tejuosho Market": "Free zobo with any meal",
  "Nike Art Gallery": "10% off prints",
};

type SeedSuggestion = {
  key: string;
  name: string;
  area: string;
  category: Category;
  reason: string;
  userId: string;
  hasVisited: boolean;
};

const SUGGESTIONS: SeedSuggestion[] = [
  { key: "jazzhole", name: "Jazzhole", area: "Ikoyi", category: "art", reason: "Record store and café. A perfect slow stop on any art quest.", userId: "u-tunde", hasVisited: true },
  { key: "badagry", name: "Badagry Heritage Museum", area: "Badagry", category: "art", reason: "History of the slave route. Could anchor a whole Badagry quest.", userId: "u-amaka", hasVisited: true },
  { key: "fpl", name: "Freedom Park Lagos", area: "Lagos Island", category: "art", reason: "Great for concerts on weekends.", userId: "u-kunle", hasVisited: true },
  { key: "mamaput", name: "Mama put by my house", area: "Yaba", category: "food", reason: "Best rice.", userId: "u-chuks", hasVisited: false },
];

type ReviewedSuggestion = SeedSuggestion & { daysAgo: number } & (
    | { status: "approved"; icon: string; /** An existing seed stop; omit to create one. */ stopName?: string }
    | { status: "rejected"; rejectReason: RejectReason }
  );

/** Suggestions already reviewed, so the quest map shows every status on seed data. */
const REVIEWED_SUGGESTIONS: ReviewedSuggestion[] = [
  // Tunde found the Shrine, so its sheet reads "discovered by @tunde".
  { key: "shrine", name: "New Afrika Shrine", area: "Agidingbi", category: "random", reason: "Live Afrobeat into the night.", userId: "u-tunde", hasVisited: true, daysAgo: 6, status: "approved", icon: "🥁", stopName: "New Afrika Shrine" },
  // Yours: approved (a new stop, "You discovered 1") and rejected.
  { key: "bogobiri", name: "Bogobiri House", area: "Ikoyi", category: "art", reason: "Live music, art on every wall and a garden bar out back.", userId: CURRENT_USER_ID, hasVisited: true, daysAgo: 5, status: "approved", icon: "🎶" },
  { key: "tbs", name: "Tafawa Balewa Sq", area: "Lagos Island", category: "photo", reason: "The horse statues at the gate make a great photo.", userId: CURRENT_USER_ID, hasVisited: true, daysAgo: 3, status: "rejected", rejectReason: "Already a stop" },
];

export function stopIdFor(name: string): string {
  return `stop-${areaId(name)}`;
}

/** `now` shifted by whole days, at a local wall-clock time. */
function localTime(now: Date, days: number, hour: number, minute: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function hoursAgo(now: Date, hours: number): string {
  return new Date(now.getTime() - hours * 3_600_000).toISOString();
}

export interface BuildSeedOptions {
  /**
   * No demo stops/quests/suggestions — for live-API testing so the UI
   * doesn't show fake mock content beside real regions/stops.
   */
  empty?: boolean;
}

export function buildSeed(now: Date = new Date(), options: BuildSeedOptions = {}): MockDb {
  const created = hoursAgo(now, 24 * 7);

  const users: MockUser[] = USERS.map((user) => ({
    ...user,
    email: `${user.handle.replace(/[^a-z0-9]/g, "")}@example.com`,
    role: "player",
    createdAt: created,
  }));

  const regions: Region[] = REGIONS.map((region, index) => ({
    id: region.id,
    name: region.name,
    icon: region.icon,
    sortOrder: index,
    city: CITIES[cityForRegionId(region.id)].label,
  }));

  const areas: Area[] = REGIONS.flatMap((region) =>
    region.areas.map((name, index) => ({
      id: areaId(name),
      name,
      regionId: region.id,
      sortOrder: index,
    })),
  );

  if (options.empty) {
    return {
      version: 1,
      nextId: 1,
      users,
      regions,
      areas,
      stops: [],
      suggestions: [],
      quests: [],
      questStops: [],
      questPlayers: [],
      checkIns: [],
      ledger: [],
    };
  }

  // A stop shared by two quests takes its icon, category and tip from the
  // first quest; the second quest keeps its own tip on the quest stop.
  const stops = new Map<string, Stop>();
  for (const quest of QUESTS) {
    for (const seedStop of quest.stops) {
      const id = stopIdFor(seedStop.name);
      if (stops.has(id)) continue;
      const [lat, lng] = AREA_CENTRES[seedStop.area]; // TODO: verify coordinates
      stops.set(id, {
        id,
        name: seedStop.name,
        areaId: areaId(seedStop.area),
        category: quest.category,
        icon: seedStop.icon,
        tip: seedStop.tip,
        lat,
        lng,
        status: seedStop.archived ? "archived" : "live",
        discoveredBy: null,
        isPartner: seedStop.name in PARTNER_PERKS,
        partnerPerk: PARTNER_PERKS[seedStop.name] ?? null,
        checkInRadiusM: null,
        maxAccuracyM: null,
        createdAt: created,
      });
    }
  }

  const quests: Quest[] = [];
  const questStops: QuestStop[] = [];
  const questPlayers: QuestPlayer[] = [];
  const checkIns: CheckIn[] = [];
  const others = users.filter((user) => user.id !== CURRENT_USER_ID);

  QUESTS.forEach((seed, questIndex) => {
    const questId = `q-${seed.key}`;
    const createdAt = hoursAgo(now, 24 * (questIndex + 1));
    quests.push({
      id: questId,
      creatorId: seed.creatorId,
      title: seed.title,
      description: seed.description,
      category: seed.category,
      level: seed.level,
      scheduledAt: seed.when ? localTime(now, ...seed.when) : null,
      cap: seed.cap,
      budget: seed.budget,
      durationText: seed.durationText,
      whatsappUrl: seed.whatsapp ? DEMO_WHATSAPP_URL : null,
      visibility: seed.visibility ?? "public",
      basedOnQuestId: null,
      hidden: false,
      createdAt,
    });

    seed.stops.forEach((seedStop, index) => {
      const stopId = stopIdFor(seedStop.name);
      questStops.push({
        questId,
        stopId,
        position: index + 1,
        estTimeText: seedStop.time,
        tip: stops.get(stopId)!.tip === seedStop.tip ? null : seedStop.tip,
      });
    });

    const withYou = seed.you ? [CURRENT_USER_ID] : [];
    const players = [
      seed.creatorId,
      ...withYou,
      ...others
        .map((user) => user.id)
        .filter((id) => id !== seed.creatorId)
        .slice(0, seed.joined - 1 - withYou.length),
    ];
    const youDone = seed.you?.completedDaysAgo ?? null;
    players.forEach((userId, index) => {
      const finished = userId === CURRENT_USER_ID && youDone !== null;
      questPlayers.push({
        questId,
        userId,
        status: "joined",
        joinedAt: index === 0 ? createdAt : hoursAgo(now, index),
        // Creator and the first guest have already tapped Start on live-feeling seeds.
        startedAt: index < 2 ? hoursAgo(now, index + 1) : null,
        completedAt: finished ? hoursAgo(now, 24 * youDone) : null,
      });
    });

    // Your verified check-ins on a quest you finished. Their XP is part of
    // the seed's starting balance, so no ledger rows are added.
    if (youDone !== null) {
      seed.stops.forEach((seedStop, index) => {
        checkIns.push({
          id: `c-seed-${seed.key}-${index + 1}`,
          questId,
          stopId: stopIdFor(seedStop.name),
          userId: CURRENT_USER_ID,
          accuracyM: 15,
          distanceM: 42,
          verified: true,
          approvedBy: null,
          createdAt: hoursAgo(now, 24 * youDone + (seed.stops.length - index)),
        });
      });
    }
  });

  const suggestions: StopSuggestion[] = SUGGESTIONS.map((seed) => ({
    id: `s-${seed.key}`,
    userId: seed.userId,
    name: seed.name,
    areaId: areaId(seed.area),
    category: seed.category,
    reason: seed.reason,
    hasVisited: seed.hasVisited,
    status: "pending",
    rejectReason: null,
    stopId: null,
    reviewedBy: null,
    reviewedAt: null,
  }));

  // The prototype header's balance, as audited ledger rows. Your 340 QP
  // includes the 50 for Bogobiri House, added below.
  const ledger: PointsEntry[] = [
    { id: "p-seed-xp", userId: CURRENT_USER_ID, kind: "xp", amount: 1280, reason: "Starting balance", refType: "seed", refId: null, createdAt: created },
    { id: "p-seed-qp", userId: CURRENT_USER_ID, kind: "qp", amount: 340 - SUGGESTION_QP, reason: "Starting balance", refType: "seed", refId: null, createdAt: created },
  ];

  // Reviewed suggestions, written as an approval or rejection would. The
  // seed has no admin account, so reviewedBy stays null.
  for (const seed of REVIEWED_SUGGESTIONS) {
    const id = `s-${seed.key}`;
    const reviewedAt = hoursAgo(now, 24 * seed.daysAgo);
    let stopId: string | null = null;
    if (seed.status === "approved") {
      stopId = stopIdFor(seed.stopName ?? seed.name);
      const existing = stops.get(stopId);
      if (existing) {
        existing.discoveredBy = seed.userId;
      } else {
        const [lat, lng] = AREA_CENTRES[seed.area]; // TODO: verify coordinates
        stops.set(stopId, {
          id: stopId,
          name: seed.name,
          areaId: areaId(seed.area),
          category: seed.category,
          icon: seed.icon,
          tip: seed.reason,
          lat,
          lng,
          status: "live",
          discoveredBy: seed.userId,
          isPartner: false,
          partnerPerk: null,
          checkInRadiusM: null,
          maxAccuracyM: null,
          createdAt: reviewedAt,
        });
      }
      ledger.push({
        id: `p-${seed.key}`,
        userId: seed.userId,
        kind: "qp",
        amount: SUGGESTION_QP,
        reason: `${seed.name} was added to the map`,
        refType: "suggestion",
        refId: id,
        createdAt: reviewedAt,
      });
    }
    suggestions.push({
      id,
      userId: seed.userId,
      name: seed.name,
      areaId: areaId(seed.area),
      category: seed.category,
      reason: seed.reason,
      hasVisited: seed.hasVisited,
      status: seed.status,
      rejectReason: seed.status === "rejected" ? seed.rejectReason : null,
      stopId,
      reviewedBy: null,
      reviewedAt,
    });
  }

  return {
    version: 1,
    nextId: 1,
    users,
    regions,
    areas,
    stops: [...stops.values()],
    suggestions,
    quests,
    questStops,
    questPlayers,
    checkIns,
    ledger,
  };
}
