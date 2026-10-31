// The mock database: one JSON document in localStorage, seeded on first use
// and saved after every mutation. Browser only, by design: while the API
// mode is "mock", data lives in the browser (see CLAUDE.md, "Data flow").

import type {
  Area,
  CheckIn,
  PointsEntry,
  Quest,
  QuestPlayer,
  QuestStop,
  Region,
  Role,
  Stop,
  StopSuggestion,
} from "../types";
import { buildSeed } from "./seed";

// Bump the suffix when the seed changes, so every browser reseeds.
export const MOCK_DB_KEY = "sq-mockdb-v8";

/** Earlier keys, removed on load so stale copies don't linger. */
const OLD_MOCK_DB_KEYS = [
  "sq-mockdb-v1",
  "sq-mockdb-v2",
  "sq-mockdb-v3",
  "sq-mockdb-v4",
  "sq-mockdb-v5",
  "sq-mockdb-v6",
  "sq-mockdb-v7",
];

/**
 * Live-API sessions get an empty mock seed (no fake stops/quests) so hybrid
 * UI doesn't mix demo data with the backend. Vitest keeps the full demo seed.
 */
export function shouldUseEmptyMockSeed(): boolean {
  if (process.env.VITEST === "true") return false;
  return Boolean(process.env.NEXT_PUBLIC_API_BASE_URL?.trim());
}

/** A user row; xpTotal, qpTotal and level are derived from the ledger. */
export interface MockUser {
  id: string;
  email: string;
  name: string;
  handle: string;
  avatarEmoji: string;
  role: Role;
  createdAt: string;
}

export interface MockDb {
  version: 1;
  /** Counter for new record ids. */
  nextId: number;
  users: MockUser[];
  regions: Region[];
  areas: Area[];
  stops: Stop[];
  suggestions: StopSuggestion[];
  quests: Quest[];
  questStops: QuestStop[];
  questPlayers: QuestPlayer[];
  checkIns: CheckIn[];
  ledger: PointsEntry[];
}

function assertBrowser(): void {
  if (typeof window === "undefined") {
    throw new Error(
      "The mock API only runs in the browser. Fetch data from a client " +
        "component through the hooks in src/lib/queries, and render a " +
        "skeleton on the server (see CLAUDE.md, Data flow).",
    );
  }
}

function save(db: MockDb): void {
  window.localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db));
}

function isMockDb(value: unknown): value is MockDb {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { version?: unknown }).version === 1 &&
    Array.isArray((value as { quests?: unknown }).quests)
  );
}

/** Reads the database, seeding it when missing or unreadable. */
export function loadDb(): MockDb {
  assertBrowser();
  for (const key of OLD_MOCK_DB_KEYS) window.localStorage.removeItem(key);
  const raw = window.localStorage.getItem(MOCK_DB_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isMockDb(parsed)) return parsed;
    } catch {
      // Corrupt JSON: fall through and reseed.
    }
  }
  const db = buildSeed(new Date(), { empty: shouldUseEmptyMockSeed() });
  save(db);
  return db;
}

/** Runs a change against the database and saves it if the change succeeds. */
export function mutateDb<T>(change: (db: MockDb) => T): T {
  const db = loadDb();
  const result = change(db);
  save(db);
  return result;
}

/** Returns a fresh id for a new record, e.g. "q-12". */
export function nextId(db: MockDb, prefix: string): string {
  const id = `${prefix}-${db.nextId}`;
  db.nextId += 1;
  return id;
}

/**
 * Dev only: deletes every quest with its stops, players and check-ins, so
 * empty states can be seen. Stops, users and points stay. resetMockDb
 * brings the quests back.
 */
export function clearMockQuests(): void {
  mutateDb((db) => {
    db.quests = [];
    db.questStops = [];
    db.questPlayers = [];
    db.checkIns = [];
  });
}

/** Throws away all mock data and reseeds with dates relative to now. */
export function resetMockDb(): void {
  assertBrowser();
  save(buildSeed(new Date(), { empty: shouldUseEmptyMockSeed() }));
}
