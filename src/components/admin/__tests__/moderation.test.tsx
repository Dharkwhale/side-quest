import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { ApiError } from "@/lib/api/types";
import { CheckInsScreen } from "../CheckInsScreen";
import { QuestsScreen } from "../QuestsScreen";
import { renderAdmin } from "./render";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

const PHOTO_STOPS = [
  "stop-jaekel-house",
  "stop-cathedral-church-of-christ",
  "stop-tafawa-balewa-square",
  "stop-lekki-ikoyi-link-bridge",
];

beforeEach(() => {
  resetMockDb();
  setRole("player");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

describe("QuestsScreen", () => {
  it("lists quests with creator, date and players, and hides one", async () => {
    setRole("admin");
    renderAdmin(<QuestsScreen />);
    const quest = (await holder.api.getAdminQuests()).find((q) => q.id === "q-photo")!;
    const toggle = await screen.findByRole("button", { name: `Hide ${quest.title}` });
    const row = toggle.closest("tr") as HTMLElement;
    expect(row.textContent).toContain(`@${quest.creator.handle}`);
    expect(row.textContent).toContain(String(quest.playerCount));
    expect(row.textContent).toContain("Public");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggle);
    await screen.findByText(`${quest.title} is hidden`);
    await waitFor(() => expect(toggle.getAttribute("aria-pressed")).toBe("true"));
    setRole("player");
    expect((await holder.api.getQuests()).some((q) => q.id === "q-photo")).toBe(false);
  });

  it("shows each quest's visibility", async () => {
    setRole("admin");
    renderAdmin(<QuestsScreen />);
    expect(await screen.findByRole("columnheader", { name: "Visibility" })).toBeTruthy();
    const row = screen.getByRole("button", { name: "Hide Birthday beach squad" }).closest("tr")!;
    expect(within(row).getByText("Invite only")).toBeTruthy();
  });

  it("shows the empty and error states", async () => {
    setRole("admin");
    mutateDb((db) => {
      db.quests = [];
    });
    renderAdmin(<QuestsScreen />);
    await screen.findByText("No quests yet");
    cleanup();

    vi.spyOn(holder.api, "getAdminQuests").mockRejectedValueOnce(new ApiError("FORBIDDEN", "Admins only"));
    renderAdmin(<QuestsScreen />);
    await screen.findByText("Couldn’t load quests");
  });
});

describe("CheckInsScreen", () => {
  it("shows the empty state", async () => {
    setRole("admin");
    renderAdmin(<CheckInsScreen />);
    await screen.findByText("Nothing to approve");
  });

  it("approves the last unverified check-in and completes the player's quest", async () => {
    await holder.api.joinQuest("q-photo");
    for (const stopId of PHOTO_STOPS.slice(0, 3)) {
      await holder.api.checkIn("q-photo", { stopId, lat: 6.45, lng: 3.39, accuracy: 12 });
    }
    await holder.api.checkIn("q-photo", {
      stopId: PHOTO_STOPS[3],
      lat: null,
      lng: null,
      accuracy: null,
      unverified: true,
    });
    const before = (await holder.api.getMe()).user.xpTotal;

    setRole("admin");
    renderAdmin(<CheckInsScreen />);
    const approve = await screen.findByRole("button", { name: "Approve You at Lekki-Ikoyi Link Bridge" });
    const row = approve.closest("tr") as HTMLElement;
    expect(row.textContent).toContain("@you");
    expect(row.textContent).toContain("Lekki-Ikoyi Link Bridge");

    fireEvent.click(approve);
    await screen.findByText("Check-in approved. @you gets 20 XP");
    await screen.findByText("Nothing to approve");

    const quest = await holder.api.getQuest("q-photo");
    expect(quest.myCompletedAt).not.toBeNull();
    expect((await holder.api.getMe()).user.xpTotal).toBe(before + 20 + quest.level * 100);
  });
});
