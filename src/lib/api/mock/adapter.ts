// Mock implementation of ApiClient. It enforces the PRD rules and throws the
// same ApiError codes the real backend will, so screens behave the same when
// the HTTP adapter replaces it.

import type { z } from "zod";
import type { ApiClient } from "../client";
import {
  approveSuggestionSchema,
  checkInSchema,
  CHECK_IN_XP,
  createQuestSchema,
  createSuggestionSchema,
  joinQuestSchema,
  questsFilterSchema,
  rejectReasonSchema,
  updateQuestSchema,
  upsertAreaSchema,
  upsertRegionSchema,
  upsertStopSchema,
  MAX_PENDING_SUGGESTIONS,
  QUEST_STOPS_MAX,
  SUGGESTION_QP,
} from "../schemas";
import {
  ApiError,
  type AdminAreaView,
  type AdminCheckInView,
  type AdminLiveQuest,
  type AdminQuestView,
  type AdminRegionView,
  type AdminSuggestionView,
  type Area,
  type CheckIn,
  type PointsKind,
  type PointsRefType,
  type PublicPlayer,
  type Quest,
  type QuestCreator,
  type QuestDetail,
  type QuestListItem,
  type QuestStopInput,
  type Region,
  type RegionId,
  type Role,
  type Stop,
  type StopView,
  type User,
} from "../types";
import { MOCK_ROLE_COOKIE, resolveRole } from "@/lib/auth/role";
import { areaId as slugAreaId } from "@/lib/tokens";
import { levelForXp } from "@/lib/levels";
import { loadDb, mutateDb, nextId, type MockDb, type MockUser } from "./db";
import { CURRENT_USER_ID } from "./seed";

export { MOCK_ROLE_COOKIE };

/** QP paid to a creator per other player who completes their quest. */
export const CREATOR_COMPLETION_QP = 30;
export const CREATOR_COMPLETION_CAP = 10;
// Screens show these too, so they live with the schemas.
export { CHECK_IN_XP, MAX_PENDING_SUGGESTIONS, SUGGESTION_QP };
/** Distance the mock reports for every verified check-in. */
const MOCK_DISTANCE_M = 42;

export interface MockAdapterOptions {
  /** Simulated network latency in ms; 0 skips the timer. */
  latency?: () => number;
  /**
   * Skip "already on the map" against mock stops. Hybrid uses this and
   * checks live GET /stops instead so suggest matches the empty live map.
   */
  skipMapDuplicateCheck?: boolean;
}

const defaultLatency = () => 200 + Math.random() * 200;

/**
 * The role set by the dev-only "sq-mock-role" cookie; player by default, and
 * always player while dev tools are off (see resolveRole).
 */
export function currentRole(): Role {
  if (typeof document === "undefined") return "player";
  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${MOCK_ROLE_COOKIE}=`));
  return resolveRole(cookie?.slice(MOCK_ROLE_COOKIE.length + 1));
}

/** Sets the dev-only role cookie for a year. Callers reload afterwards. */
export function setMockRole(role: Role): void {
  document.cookie = `${MOCK_ROLE_COOKIE}=${role}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}

// The level curve is shared with the header's XP bar.
export { levelForXp };

/** Lower-case and strip everything but letters and digits. */
export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ---------------------------------------------------------------------------
// Helpers over the database
// ---------------------------------------------------------------------------

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.join(".");
    const message = issue?.message ?? "Invalid request";
    throw new ApiError("VALIDATION", field ? `${field}: ${message}` : message);
  }
  return result.data;
}

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function isToday(iso: string): boolean {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function isLive(quest: Quest): boolean {
  return quest.scheduledAt === null || isToday(quest.scheduledAt);
}

function firstName(name: string): string {
  return name.split(" ")[0];
}

function findUser(db: MockDb, id: string): MockUser {
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new ApiError("NOT_FOUND", "User not found");
  return user;
}

function userView(db: MockDb, user: MockUser, role: Role): User {
  const sum = (kind: PointsKind) =>
    db.ledger
      .filter((entry) => entry.userId === user.id && entry.kind === kind)
      .reduce((total, entry) => total + entry.amount, 0);
  const xpTotal = sum("xp");
  return { ...user, role, xpTotal, qpTotal: sum("qp"), level: levelForXp(xpTotal) };
}

function creatorView(db: MockDb, userId: string): QuestCreator {
  const user = findUser(db, userId);
  return { name: user.name, handle: user.handle, avatarEmoji: user.avatarEmoji };
}

function stopView(db: MockDb, stop: Stop): StopView {
  const area = db.areas.find((a) => a.id === stop.areaId);
  const discoverer = stop.discoveredBy
    ? db.users.find((u) => u.id === stop.discoveredBy)
    : undefined;
  return {
    ...stop,
    areaName: area?.name ?? "",
    regionId: area?.regionId ?? "main",
    discoveredByHandle: discoverer?.handle ?? null,
  };
}

function findStop(db: MockDb, id: string): Stop {
  const stop = db.stops.find((s) => s.id === id);
  if (!stop) throw new ApiError("NOT_FOUND", "Stop not found");
  return stop;
}

function findQuest(db: MockDb, id: string, role: Role): Quest {
  const quest = db.quests.find((q) => q.id === id);
  if (!quest || (quest.hidden && role !== "admin")) {
    throw new ApiError("NOT_FOUND", "Quest not found");
  }
  return quest;
}

/**
 * Whether a quest shows in public lists (Discover, stop details). Hidden and
 * invite-only quests don't, but invite-only ones still open by id.
 */
function isListed(quest: Quest): boolean {
  return !quest.hidden && quest.visibility === "public";
}

/**
 * The origin's id, but only while the origin is listed. An invite-only
 * quest's id is its invite link, so a public copy must never reveal it.
 */
function listedOrigin(db: MockDb, quest: Quest): string | null {
  const origin = db.quests.find((q) => q.id === quest.basedOnQuestId);
  return origin && isListed(origin) ? origin.id : null;
}

function playersOf(db: MockDb, questId: string) {
  return db.questPlayers.filter((p) => p.questId === questId);
}

function membership(db: MockDb, questId: string, userId: string) {
  return db.questPlayers.find((p) => p.questId === questId && p.userId === userId);
}

function joinedCount(db: MockDb, questId: string): number {
  return playersOf(db, questId).filter((p) => p.status === "joined").length;
}

function routeOf(db: MockDb, questId: string) {
  return db.questStops
    .filter((qs) => qs.questId === questId)
    .sort((a, b) => a.position - b.position);
}

function hasOthers(db: MockDb, quest: Quest): boolean {
  return playersOf(db, quest.id).some(
    (p) => p.userId !== quest.creatorId && p.status !== "left",
  );
}

function questListItem(db: MockDb, quest: Quest, userId: string): QuestListItem {
  const mine = membership(db, quest.id, userId);
  const myStatus = mine && mine.status !== "left" ? mine.status : "none";
  const isCreator = quest.creatorId === userId;
  // Build field by field so whatsappUrl and creatorId never leak into lists.
  return {
    id: quest.id,
    title: quest.title,
    description: quest.description,
    category: quest.category,
    level: quest.level,
    scheduledAt: quest.scheduledAt,
    cap: quest.cap,
    budget: quest.budget,
    durationText: quest.durationText,
    visibility: quest.visibility,
    basedOnQuestId: listedOrigin(db, quest),
    hidden: quest.hidden,
    createdAt: quest.createdAt,
    creator: creatorView(db, quest.creatorId),
    stops: routeOf(db, quest.id).map((qs) => {
      const stop = stopView(db, findStop(db, qs.stopId));
      return { position: qs.position, estTimeText: qs.estTimeText, tip: qs.tip ?? stop.tip, stop };
    }),
    playerCount: joinedCount(db, quest.id),
    myStatus,
    myCheckIns: db.checkIns
      .filter((c) => c.questId === quest.id && c.userId === userId)
      .map((c) => ({ stopId: c.stopId, verified: c.verified })),
    isLive: isLive(quest),
    isCreator,
    canEdit: isCreator && !hasOthers(db, quest),
    myCompletedAt: mine?.completedAt ?? null,
    myStartedAt: mine?.startedAt ?? null,
  };
}

function questDetail(db: MockDb, quest: Quest, userId: string): QuestDetail {
  const item = questListItem(db, quest, userId);
  const players: PublicPlayer[] = playersOf(db, quest.id)
    .filter((p) => p.status === "joined")
    .map((p) => {
      const user = findUser(db, p.userId);
      return {
        firstName: firstName(user.name),
        avatarEmoji: user.avatarEmoji,
        startedAt: p.startedAt,
      };
    });
  return {
    ...item,
    players,
    // PRD security rule: only joined players get the group link.
    whatsappUrl: item.myStatus === "joined" ? quest.whatsappUrl : null,
  };
}

function adminQuestView(db: MockDb, quest: Quest): AdminQuestView {
  return {
    ...quest,
    creator: creatorView(db, quest.creatorId),
    playerCount: joinedCount(db, quest.id),
    stopCount: routeOf(db, quest.id).length,
  };
}

function adminCheckInView(db: MockDb, checkIn: CheckIn): AdminCheckInView {
  const user = findUser(db, checkIn.userId);
  return {
    ...checkIn,
    questTitle: db.quests.find((q) => q.id === checkIn.questId)?.title ?? "",
    stopName: db.stops.find((s) => s.id === checkIn.stopId)?.name ?? "",
    player: { name: user.name, handle: user.handle },
  };
}

function award(
  db: MockDb,
  userId: string,
  kind: PointsKind,
  amount: number,
  reason: string,
  refType: PointsRefType,
  refId: string,
): void {
  db.ledger.push({
    id: nextId(db, "p"),
    userId,
    kind,
    amount,
    reason,
    refType,
    refId,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Completes the quest for a player once every stop has a verified check-in:
 * level × 100 XP, completedAt, and 30 QP to the creator (capped at 10 a quest).
 * Returns the XP awarded to the player.
 */
function completeIfDone(db: MockDb, quest: Quest, userId: string): number {
  const player = membership(db, quest.id, userId);
  if (!player || player.completedAt) return 0;
  const verified = new Set(
    db.checkIns
      .filter((c) => c.questId === quest.id && c.userId === userId && c.verified)
      .map((c) => c.stopId),
  );
  if (!routeOf(db, quest.id).every((qs) => verified.has(qs.stopId))) return 0;

  player.completedAt = new Date().toISOString();
  const xp = quest.level * 100;
  award(db, userId, "xp", xp, `Completed ${quest.title}`, "quest", quest.id);

  if (userId !== quest.creatorId) {
    const paid = db.ledger.filter(
      (e) =>
        e.userId === quest.creatorId &&
        e.kind === "qp" &&
        e.refType === "quest" &&
        e.refId === quest.id,
    ).length;
    if (paid < CREATOR_COMPLETION_CAP) {
      award(
        db,
        quest.creatorId,
        "qp",
        CREATOR_COMPLETION_QP,
        `A player completed ${quest.title}`,
        "quest",
        quest.id,
      );
    }
  }
  return xp;
}

/** Checks a route: every stop must exist and be live, unless it's already on the quest. */
function buildRoute(
  db: MockDb,
  questId: string,
  stops: QuestStopInput[],
  allowed: Set<string> = new Set(),
) {
  return stops.map((input, index) => {
    const stop = db.stops.find((s) => s.id === input.stopId);
    if (!stop || (stop.status !== "live" && !allowed.has(stop.id))) {
      throw new ApiError("VALIDATION", `Stop ${input.stopId} is not a live stop`);
    }
    return {
      questId,
      stopId: stop.id,
      position: index + 1,
      estTimeText: input.estTimeText,
      tip: input.tip ?? null,
    };
  });
}

function assertNotPast(scheduledAt: string | null | undefined): void {
  if (scheduledAt && new Date(scheduledAt) < startOfToday()) {
    throw new ApiError("VALIDATION", "scheduledAt: Pick today or a later date");
  }
}

function requireAdmin(): void {
  if (currentRole() !== "admin") {
    throw new ApiError("FORBIDDEN", "Admins only");
  }
}

function areaExists(db: MockDb, areaId: string): void {
  if (!db.areas.some((a) => a.id === areaId)) {
    throw new ApiError("VALIDATION", "areaId: Unknown area");
  }
}

/** Stable 1-based region id matching seed order (sortOrder then id). */
function mockRegionApiId(db: MockDb, regionId: string): number {
  const ordered = [...db.regions].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
  );
  const index = ordered.findIndex((r) => r.id === regionId);
  return index >= 0 ? index + 1 : 1;
}

function mockRegionByApiId(db: MockDb, regionApiId: number) {
  const ordered = [...db.regions].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
  );
  const region = ordered[regionApiId - 1];
  if (!region) throw new ApiError("VALIDATION", "Unknown region");
  return region;
}

/** Stable 1-based area id matching insertion order in the mock db. */
function mockAreaApiId(db: MockDb, area: Area): number {
  const index = db.areas.findIndex((a) => a.id === area.id);
  return index >= 0 ? index + 1 : db.areas.length;
}

function endOfToday(): Date {
  const d = startOfToday();
  d.setDate(d.getDate() + 1);
  return d;
}

/** Quests scheduled for today (local) that use a stop in this area. */
function liveQuestsForArea(db: MockDb, area: Area): AdminLiveQuest[] {
  const stopIds = new Set(db.stops.filter((s) => s.areaId === area.id).map((s) => s.id));
  if (stopIds.size === 0) return [];
  const today = startOfToday();
  const tomorrow = endOfToday();
  return db.quests
    .filter((q) => {
      if (q.hidden || q.scheduledAt == null) return false;
      const when = new Date(q.scheduledAt);
      if (when < today || when >= tomorrow) return false;
      return db.questStops.some((qs) => qs.questId === q.id && stopIds.has(qs.stopId));
    })
    .map((q) => ({ id: q.id, title: q.title }));
}

function suggestionCountForArea(db: MockDb, areaId: string): number {
  return db.suggestions.filter((s) => s.areaId === areaId).length;
}

function stopCountForArea(db: MockDb, areaId: string): number {
  return db.stops.filter((s) => s.areaId === areaId).length;
}

function adminAreaView(db: MockDb, area: Area): AdminAreaView {
  const region = db.regions.find((r) => r.id === area.regionId);
  const liveQuests = liveQuestsForArea(db, area);
  const stopCount = stopCountForArea(db, area.id);
  const suggestions = suggestionCountForArea(db, area.id);
  const locked = liveQuests.length > 0;
  return {
    id: mockAreaApiId(db, area),
    name: area.name,
    sortOrder: area.sortOrder,
    regionApiId: mockRegionApiId(db, area.regionId),
    regionId: area.regionId,
    regionName: region?.name ?? area.regionId,
    regionIcon: region?.icon ?? "",
    city: region?.city ?? "",
    stopCount,
    locked,
    liveQuests,
    canDelete: !locked && stopCount === 0 && suggestions === 0,
  };
}

function adminRegionView(db: MockDb, region: Region): AdminRegionView {
  const areas = db.areas.filter((a) => a.regionId === region.id);
  const liveQuests = areas.flatMap((a) => liveQuestsForArea(db, a));
  const uniqueLive = [...new Map(liveQuests.map((q) => [q.id, q])).values()];
  const stopCount = areas.reduce((n, a) => n + stopCountForArea(db, a.id), 0);
  const suggestionCount = areas.reduce((n, a) => n + suggestionCountForArea(db, a.id), 0);
  const locked = uniqueLive.length > 0;
  return {
    id: mockRegionApiId(db, region.id),
    name: region.name,
    icon: region.icon,
    city: region.city,
    sortOrder: region.sortOrder,
    areaCount: areas.length,
    stopCount,
    locked,
    liveQuests: uniqueLive,
    canDelete: !locked && stopCount === 0 && suggestionCount === 0,
  };
}

function nextSortInRegion(db: MockDb, regionId: RegionId): number {
  const orders = db.areas.filter((a) => a.regionId === regionId).map((a) => a.sortOrder);
  return orders.length === 0 ? 1 : Math.max(...orders) + 1;
}

function nextRegionSort(db: MockDb): number {
  const orders = db.regions.map((r) => r.sortOrder);
  return orders.length === 0 ? 1 : Math.max(...orders) + 1;
}

/** The prototype's looksLike(): exact match, or one name containing the other. */
function lookalikeStop(db: MockDb, name: string): Stop | undefined {
  const n = normalizeName(name);
  return db.stops.find((stop) => {
    if (stop.status !== "live") return false;
    const m = normalizeName(stop.name);
    return m === n || (m.length > 4 && n.includes(m)) || (n.length > 4 && m.includes(n));
  });
}

// ---------------------------------------------------------------------------
// Adapter
// ---------------------------------------------------------------------------

export function createMockAdapter(options: MockAdapterOptions = {}): ApiClient {
  const latency = options.latency ?? defaultLatency;
  const skipMapDuplicateCheck = options.skipMapDuplicateCheck ?? false;
  const me = CURRENT_USER_ID;

  /** Waits like a network call, then runs the handler. Errors reject. */
  async function respond<T>(handler: () => T): Promise<T> {
    const ms = latency();
    if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
    return handler();
  }

  const read = <T>(handler: (db: MockDb) => T) => respond(() => handler(loadDb()));
  const write = <T>(handler: (db: MockDb) => T) => respond(() => mutateDb(handler));

  return {
    getQuests: (filter = {}) =>
      read((db) => {
        const { category } = parse(questsFilterSchema, filter);
        const today = startOfToday();
        return db.quests
          .filter(isListed)
          .filter((q) => !category || q.category === category)
          .filter((q) => q.scheduledAt === null || new Date(q.scheduledAt) >= today)
          .sort((a, b) => {
            // Soonest scheduled first; self-paced after, newest first.
            if (a.scheduledAt && b.scheduledAt) {
              return Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);
            }
            if (a.scheduledAt) return -1;
            if (b.scheduledAt) return 1;
            return Date.parse(b.createdAt) - Date.parse(a.createdAt);
          })
          .map((q) => questListItem(db, q, me));
      }),

    getQuest: (id) =>
      read((db) => questDetail(db, findQuest(db, id, currentRole()), me)),

    createQuest: (rawInput) =>
      write((db) => {
        const input = parse(createQuestSchema, rawInput);
        assertNotPast(input.scheduledAt);
        const now = new Date().toISOString();
        const quest: Quest = {
          id: nextId(db, "q"),
          creatorId: me,
          title: input.title,
          description: input.description,
          category: input.category,
          level: Math.min(input.stops.length, QUEST_STOPS_MAX),
          scheduledAt: input.scheduledAt,
          cap: input.cap,
          budget: input.budget,
          durationText: input.durationText,
          whatsappUrl: input.whatsappUrl,
          visibility: input.visibility,
          // Only a quest that exists counts as the origin. The original
          // itself is never touched.
          basedOnQuestId: db.quests.some((q) => q.id === input.basedOnQuestId)
            ? input.basedOnQuestId!
            : null,
          hidden: false,
          createdAt: now,
        };
        db.questStops.push(...buildRoute(db, quest.id, input.stops));
        db.quests.push(quest);
        // The creator auto-joins.
        db.questPlayers.push({
          questId: quest.id,
          userId: me,
          status: "joined",
          joinedAt: now,
          startedAt: null,
          completedAt: null,
        });
        return questDetail(db, quest, me);
      }),

    updateQuest: (id, rawInput) =>
      write((db) => {
        const quest = findQuest(db, id, currentRole());
        if (quest.creatorId !== me) {
          throw new ApiError("FORBIDDEN", "Only the creator can edit this quest");
        }
        if (hasOthers(db, quest)) {
          throw new ApiError("CONFLICT", "Someone has joined, so the quest can't be edited");
        }
        const input = parse(updateQuestSchema, rawInput);
        assertNotPast(input.scheduledAt);
        const { stops, ...details } = input;
        Object.assign(quest, details);
        if (stops) {
          const current = routeOf(db, quest.id).map((qs) => qs.stopId);
          const route = buildRoute(db, quest.id, stops, new Set(current));
          db.questStops = db.questStops.filter((qs) => qs.questId !== quest.id);
          db.questStops.push(...route);
          quest.level = Math.min(route.length, QUEST_STOPS_MAX);
        }
        return questDetail(db, quest, me);
      }),

    deleteQuest: (id) =>
      write((db) => {
        const quest = findQuest(db, id, currentRole());
        if (quest.creatorId !== me) {
          throw new ApiError("FORBIDDEN", "Only the creator can delete this quest");
        }
        if (hasOthers(db, quest)) {
          throw new ApiError("CONFLICT", "Someone has joined, so the quest can't be deleted");
        }
        db.quests = db.quests.filter((q) => q.id !== id);
        db.questStops = db.questStops.filter((qs) => qs.questId !== id);
        db.questPlayers = db.questPlayers.filter((p) => p.questId !== id);
        db.checkIns = db.checkIns.filter((c) => c.questId !== id);
      }),

    joinQuest: (id, rawInput = {}) =>
      write((db) => {
        const quest = findQuest(db, id, currentRole());
        const input = parse(joinQuestSchema, rawInput);
        const existing = membership(db, id, me);
        if (existing && existing.status !== "left") return questDetail(db, quest, me);

        const full = quest.cap !== null && joinedCount(db, id) >= quest.cap;
        if (full && !input.waitlist) {
          throw new ApiError("QUEST_FULL", "This quest is full. Join the waitlist instead.");
        }
        const status = full ? "waitlist" : "joined";
        const joinedAt = new Date().toISOString();
        if (existing) {
          Object.assign(existing, { status, joinedAt });
        } else {
          db.questPlayers.push({
            questId: id,
            userId: me,
            status,
            joinedAt,
            startedAt: null,
            completedAt: null,
          });
        }
        return questDetail(db, quest, me);
      }),

    leaveQuest: (id) =>
      write((db) => {
        const quest = findQuest(db, id, currentRole());
        if (quest.creatorId === me) {
          throw new ApiError("CONFLICT", "Creators can't leave their own quest; delete it instead");
        }
        const existing = membership(db, id, me);
        if (existing) {
          existing.status = "left";
          existing.startedAt = null;
        }
        return questDetail(db, quest, me);
      }),

    startQuest: (id) =>
      write((db) => {
        const quest = findQuest(db, id, currentRole());
        const existing = membership(db, id, me);
        if (existing?.status !== "joined") {
          throw new ApiError("FORBIDDEN", "Join the quest before you start");
        }
        if (!existing.startedAt) {
          existing.startedAt = new Date().toISOString();
        }
        return questDetail(db, quest, me);
      }),

    checkIn: (questId, rawInput) =>
      write((db) => {
        const input = parse(checkInSchema, rawInput);
        const quest = findQuest(db, questId, currentRole());
        if (membership(db, questId, me)?.status !== "joined") {
          throw new ApiError("FORBIDDEN", "Join the quest to check in");
        }
        if (!routeOf(db, questId).some((qs) => qs.stopId === input.stopId)) {
          throw new ApiError("NOT_FOUND", "That stop isn't on this quest");
        }
        if (!isLive(quest)) {
          const opens = new Date(quest.scheduledAt!).toDateString();
          throw new ApiError("NOT_LIVE", `Check-in opens on ${opens}`);
        }
        const done = db.checkIns.some(
          (c) => c.questId === questId && c.stopId === input.stopId && c.userId === me,
        );
        if (done) throw new ApiError("DUPLICATE", "You've already checked in here");

        // TODO: real distance check is server-side (Haversine, 200 m, 100 m accuracy).
        const verified = input.unverified !== true;
        const checkInId = nextId(db, "c");
        // Built field by field: raw lat/lng are never stored.
        db.checkIns.push({
          id: checkInId,
          questId,
          stopId: input.stopId,
          userId: me,
          accuracyM: input.accuracy,
          distanceM: verified ? MOCK_DISTANCE_M : null,
          verified,
          approvedBy: null,
          createdAt: new Date().toISOString(),
        });

        // Unverified check-ins earn nothing until an admin approves them.
        if (!verified) {
          return { verified, distanceM: null, xpAwarded: 0, questCompleted: false };
        }
        const stopName = findStop(db, input.stopId).name;
        award(db, me, "xp", CHECK_IN_XP, `Checked in at ${stopName}`, "check_in", checkInId);
        const bonus = completeIfDone(db, quest, me);
        return {
          verified,
          distanceM: MOCK_DISTANCE_M,
          xpAwarded: CHECK_IN_XP + bonus,
          questCompleted: bonus > 0,
        };
      }),

    getRegions: () =>
      read((db) =>
        [...db.regions]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((region) => ({
            id: region.id,
            name: region.name,
            icon: region.icon,
            sortOrder: region.sortOrder,
            apiId: mockRegionApiId(db, region.id),
            areas: db.areas
              .filter((a) => a.regionId === region.id)
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((a) => ({ id: a.id, name: a.name, apiId: mockAreaApiId(db, a) })),
          })),
      ),

    getStops: () =>
      read((db) => db.stops.filter((s) => s.status === "live").map((s) => stopView(db, s))),

    getStop: (id) =>
      read((db) => {
        const stop = findStop(db, id);
        if (stop.status !== "live" && currentRole() !== "admin") {
          throw new ApiError("NOT_FOUND", "Stop not found");
        }
        const questIds = new Set(
          db.questStops.filter((qs) => qs.stopId === id).map((qs) => qs.questId),
        );
        return {
          ...stopView(db, stop),
          quests: db.quests
            .filter((q) => questIds.has(q.id) && isListed(q))
            .map((q) => ({ id: q.id, title: q.title, category: q.category })),
        };
      }),

    createSuggestion: (rawInput) =>
      write((db) => {
        const input = parse(createSuggestionSchema, rawInput);
        areaExists(db, input.areaId);
        const name = normalizeName(input.name);
        if (!skipMapDuplicateCheck) {
          const stop = db.stops.find(
            (s) => s.status === "live" && normalizeName(s.name) === name,
          );
          // The messages are the copy the Suggest form shows under the name.
          if (stop) throw new ApiError("DUPLICATE", `${stop.name} is already on the map`);
        }
        const pending = db.suggestions.filter((s) => s.status === "pending");
        const suggested = pending.find((s) => normalizeName(s.name) === name);
        if (suggested) {
          throw new ApiError("DUPLICATE", `${suggested.name} is already in the review queue`);
        }
        if (pending.filter((s) => s.userId === me).length >= MAX_PENDING_SUGGESTIONS) {
          throw new ApiError(
            "LIMIT_REACHED",
            `You can have ${MAX_PENDING_SUGGESTIONS} suggestions waiting at a time`,
          );
        }
        const suggestion = {
          id: nextId(db, "s"),
          userId: me,
          ...input,
          status: "pending" as const,
          rejectReason: null,
          stopId: null,
          reviewedBy: null,
          reviewedAt: null,
        };
        db.suggestions.push(suggestion);
        return suggestion;
      }),

    getMe: () =>
      read((db) => {
        const quests = db.quests.map((q) => questListItem(db, q, me));
        return {
          user: userView(db, findUser(db, me), currentRole()),
          // Newest first, so a just-published quest leads "Created by you".
          createdQuests: quests
            .filter((q) => q.isCreator)
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
          joinedQuests: quests.filter((q) => !q.isCreator && q.myStatus !== "none"),
          // Newest first (insertion order reversed), so a fresh one leads the list.
          suggestions: db.suggestions.filter((s) => s.userId === me).reverse(),
        };
      }),

    // -- Admin --------------------------------------------------------------

    getSuggestions: () =>
      read((db) => {
        requireAdmin();
        return db.suggestions
          .filter((s) => s.status === "pending")
          .map((s): AdminSuggestionView => {
            const user = findUser(db, s.userId);
            const lookalike = lookalikeStop(db, s.name);
            return {
              ...s,
              suggester: { name: user.name, handle: user.handle },
              areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? "",
              duplicateOf: lookalike
                ? {
                    id: lookalike.id,
                    name: lookalike.name,
                    areaName: db.areas.find((a) => a.id === lookalike.areaId)?.name ?? "",
                  }
                : null,
            };
          });
      }),

    approveSuggestion: (id, rawInput) =>
      write((db) => {
        requireAdmin();
        const suggestion = db.suggestions.find((s) => s.id === id);
        if (!suggestion) throw new ApiError("NOT_FOUND", "Suggestion not found");
        if (suggestion.status !== "pending") {
          throw new ApiError("CONFLICT", "This suggestion has already been reviewed");
        }
        const input = parse(approveSuggestionSchema, rawInput);
        const name = input.name ?? suggestion.name;
        assertUniqueStop(db, name, suggestion.areaId);
        const now = new Date().toISOString();
        const stop: Stop = {
          id: nextId(db, "stop"),
          name,
          areaId: suggestion.areaId,
          category: suggestion.category,
          icon: input.icon,
          tip: input.tip ?? suggestion.reason,
          lat: input.lat,
          lng: input.lng,
          status: "live",
          discoveredBy: suggestion.userId,
          isPartner: false,
          partnerPerk: null,
          checkInRadiusM: null,
          maxAccuracyM: null,
          createdAt: now,
        };
        db.stops.push(stop);
        Object.assign(suggestion, {
          status: "approved",
          stopId: stop.id,
          reviewedBy: me,
          reviewedAt: now,
        });
        award(
          db,
          suggestion.userId,
          "qp",
          SUGGESTION_QP,
          `${name} was added to the map`,
          "suggestion",
          suggestion.id,
        );
        return stop;
      }),

    rejectSuggestion: (id, rawReason) =>
      write((db) => {
        requireAdmin();
        const reason = parse(rejectReasonSchema, rawReason);
        const suggestion = db.suggestions.find((s) => s.id === id);
        if (!suggestion) throw new ApiError("NOT_FOUND", "Suggestion not found");
        if (suggestion.status !== "pending") {
          throw new ApiError("CONFLICT", "This suggestion has already been reviewed");
        }
        Object.assign(suggestion, {
          status: "rejected",
          rejectReason: reason,
          reviewedBy: me,
          reviewedAt: new Date().toISOString(),
        });
        return suggestion;
      }),

    getAdminStops: () =>
      read((db) => {
        requireAdmin();
        return db.stops.map((s) => stopView(db, s));
      }),

    upsertStop: (rawInput) =>
      write((db) => {
        requireAdmin();
        const { id, ...fields } = parse(upsertStopSchema, rawInput);
        areaExists(db, fields.areaId);
        assertUniqueStop(db, fields.name, fields.areaId, id);
        if (id) {
          const stop = findStop(db, id);
          // discoveredBy and createdAt are server-owned and never change here.
          Object.assign(stop, fields);
          return stop;
        }
        const stop: Stop = {
          id: nextId(db, "stop"),
          ...fields,
          checkInRadiusM: fields.checkInRadiusM ?? null,
          maxAccuracyM: fields.maxAccuracyM ?? null,
          discoveredBy: null,
          createdAt: new Date().toISOString(),
        };
        db.stops.push(stop);
        return stop;
      }),

    getAdminAreas: () =>
      read((db) => {
        requireAdmin();
        return [...db.areas]
          .sort(
            (a, b) =>
              mockRegionApiId(db, a.regionId) - mockRegionApiId(db, b.regionId) ||
              a.sortOrder - b.sortOrder ||
              a.name.localeCompare(b.name),
          )
          .map((a) => adminAreaView(db, a));
      }),

    upsertArea: (rawInput) =>
      write((db) => {
        requireAdmin();
        const input = parse(upsertAreaSchema, rawInput);
        const region = mockRegionByApiId(db, input.regionApiId);
        const duplicate = db.areas.find(
          (a) =>
            a.name.toLowerCase() === input.name.toLowerCase() &&
            mockAreaApiId(db, a) !== input.id,
        );
        if (duplicate) {
          throw new ApiError("DUPLICATE", `${input.name} is already an area`);
        }
        if (input.id) {
          const area = db.areas.find((a) => mockAreaApiId(db, a) === input.id);
          if (!area) throw new ApiError("NOT_FOUND", "Area not found");
          const view = adminAreaView(db, area);
          if (view.locked) {
            const title = view.liveQuests[0]?.title ?? "A quest";
            throw new ApiError(
              "CONFLICT",
              `"${title}" is happening in ${area.name} today, so the area can't be edited until it ends`,
            );
          }
          area.name = input.name;
          area.regionId = region.id;
          if (input.sortOrder != null) area.sortOrder = input.sortOrder;
          return adminAreaView(db, area);
        }
        const slug = slugAreaId(input.name);
        if (db.areas.some((a) => a.id === slug)) {
          throw new ApiError("DUPLICATE", `${input.name} is already an area`);
        }
        const area: Area = {
          id: slug,
          name: input.name,
          regionId: region.id,
          sortOrder: input.sortOrder ?? nextSortInRegion(db, region.id),
        };
        db.areas.push(area);
        return adminAreaView(db, area);
      }),

    deleteArea: (id) =>
      write((db) => {
        requireAdmin();
        const area = db.areas.find((a) => mockAreaApiId(db, a) === id);
        if (!area) throw new ApiError("NOT_FOUND", "Area not found");
        const view = adminAreaView(db, area);
        if (view.locked) {
          const title = view.liveQuests[0]?.title ?? "A quest";
          throw new ApiError(
            "CONFLICT",
            `"${title}" is happening in ${area.name} today, so the area can't be deleted until it ends`,
          );
        }
        if (!view.canDelete) {
          const suggestions = suggestionCountForArea(db, area.id);
          throw new ApiError(
            "CONFLICT",
            `${area.name} can't be deleted while it still has ${view.stopCount} stop${view.stopCount === 1 ? "" : "s"}${suggestions ? ` and ${suggestions} suggestion${suggestions === 1 ? "" : "s"}` : ""}. Move the stops to another area first`,
          );
        }
        db.areas = db.areas.filter((a) => a.id !== area.id);
      }),

    getAdminRegions: () =>
      read((db) => {
        requireAdmin();
        return [...db.regions]
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
          .map((r) => adminRegionView(db, r));
      }),

    upsertRegion: (rawInput) =>
      write((db) => {
        requireAdmin();
        const input = parse(upsertRegionSchema, rawInput);
        const duplicate = db.regions.find(
          (r) =>
            r.name.toLowerCase() === input.name.toLowerCase() &&
            mockRegionApiId(db, r.id) !== input.id,
        );
        if (duplicate) {
          throw new ApiError("DUPLICATE", `${input.name} is already a region`);
        }
        if (input.id) {
          const region = db.regions.find((r) => mockRegionApiId(db, r.id) === input.id);
          if (!region) throw new ApiError("NOT_FOUND", "Region not found");
          const view = adminRegionView(db, region);
          if (view.locked) {
            throw new ApiError(
              "CONFLICT",
              `A quest is happening in ${region.name} today, so the region can't be edited until it ends`,
            );
          }
          region.name = input.name;
          region.icon = input.icon;
          region.city = input.city;
          if (input.sortOrder != null) region.sortOrder = input.sortOrder;
          return adminRegionView(db, region);
        }
        const id = slugAreaId(input.name) as RegionId;
        if (db.regions.some((r) => r.id === id)) {
          throw new ApiError("DUPLICATE", `${input.name} is already a region`);
        }
        const region: Region = {
          id,
          name: input.name,
          icon: input.icon,
          city: input.city,
          sortOrder: input.sortOrder ?? nextRegionSort(db),
        };
        db.regions.push(region);
        return adminRegionView(db, region);
      }),

    deleteRegion: (id) =>
      write((db) => {
        requireAdmin();
        const region = db.regions.find((r) => mockRegionApiId(db, r.id) === id);
        if (!region) throw new ApiError("NOT_FOUND", "Region not found");
        const view = adminRegionView(db, region);
        if (view.locked) {
          throw new ApiError(
            "CONFLICT",
            `A quest is happening in ${region.name} today, so the region can't be deleted until it ends`,
          );
        }
        if (!view.canDelete) {
          throw new ApiError(
            "CONFLICT",
            `${region.name} can't be deleted while its areas still have ${view.stopCount} stops. Move the stops to another area first`,
          );
        }
        db.areas = db.areas.filter((a) => a.regionId !== region.id);
        db.regions = db.regions.filter((r) => r.id !== region.id);
      }),

    getAdminQuests: () =>
      read((db) => {
        requireAdmin();
        return db.quests.map((q) => adminQuestView(db, q));
      }),

    setQuestHidden: (id, hidden) =>
      write((db) => {
        requireAdmin();
        const quest = findQuest(db, id, "admin");
        quest.hidden = hidden === true;
        return adminQuestView(db, quest);
      }),

    getUnverifiedCheckIns: () =>
      read((db) => {
        requireAdmin();
        return db.checkIns.filter((c) => !c.verified).map((c) => adminCheckInView(db, c));
      }),

    approveCheckIn: (id) =>
      write((db) => {
        requireAdmin();
        const checkIn = db.checkIns.find((c) => c.id === id);
        if (!checkIn) throw new ApiError("NOT_FOUND", "Check-in not found");
        if (checkIn.verified) {
          throw new ApiError("CONFLICT", "This check-in is already verified");
        }
        checkIn.verified = true;
        checkIn.approvedBy = me;
        const quest = db.quests.find((q) => q.id === checkIn.questId);
        const stopName = db.stops.find((s) => s.id === checkIn.stopId)?.name ?? "a stop";
        award(
          db,
          checkIn.userId,
          "xp",
          CHECK_IN_XP,
          `Checked in at ${stopName}`,
          "check_in",
          checkIn.id,
        );
        if (quest) completeIfDone(db, quest, checkIn.userId);
        return adminCheckInView(db, checkIn);
      }),
  };
}

/** PRD: unique index on lower(name) + area_id. */
function assertUniqueStop(db: MockDb, name: string, areaId: string, exceptId?: string): void {
  const lower = name.trim().toLowerCase();
  const clash = db.stops.find(
    (s) => s.id !== exceptId && s.areaId === areaId && s.name.trim().toLowerCase() === lower,
  );
  if (clash) throw new ApiError("DUPLICATE", `${clash.name} is already a stop in this area`);
}
