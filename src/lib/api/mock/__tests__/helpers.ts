import { expect } from "vitest";
import type { CreateQuestInput, ErrorCode, Role } from "../../types";
import { MOCK_ROLE_COOKIE, createMockAdapter } from "../adapter";
import { resetMockDb } from "../db";

export function setRole(role: Role): void {
  document.cookie = `${MOCK_ROLE_COOKIE}=${role}; path=/`;
}

/** Fresh seed, player role, and an adapter with no latency. */
export function setup() {
  resetMockDb();
  setRole("player");
  return createMockAdapter({ latency: () => 0 });
}

export async function expectCode(promise: Promise<unknown>, code: ErrorCode) {
  await expect(promise).rejects.toMatchObject({ name: "ApiError", code });
}

export function questInput(overrides: Partial<CreateQuestInput> = {}): CreateQuestInput {
  return {
    title: "Test quest",
    description: "A quest for tests",
    category: "food",
    scheduledAt: null,
    cap: 6,
    budget: "under_5k",
    durationText: "3 hrs",
    whatsappUrl: null,
    visibility: "public",
    stops: [
      { stopId: "stop-tejuosho-market", estTimeText: "1 hr" },
      { stopId: "stop-amala-shitta", estTimeText: "1 hr" },
    ],
    ...overrides,
  };
}

export const SIX_STOPS = [
  "stop-tejuosho-market",
  "stop-amala-shitta",
  "stop-glover-court-suya",
  "stop-yellow-chilli",
  "stop-nike-art-gallery",
  "stop-freedom-park",
].map((stopId) => ({ stopId, estTimeText: "1 hr" }));
