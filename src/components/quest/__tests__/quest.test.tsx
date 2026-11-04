import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/candy/Toast";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { ApiError, type QuestDetail } from "@/lib/api/types";
import { signInForTests, signOutForTests } from "@/lib/auth/testSession";
import { footerAction } from "../QuestFooter";
import { QuestDetailScreen } from "../QuestDetailScreen";
import { directionsUrl } from "../StopSheet";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/candy/confetti", () => ({ confetti: vi.fn() }));

const COORDS = { latitude: 6.5, longitude: 3.37, accuracy: 12 };

/** A minimal Run it back copy of a seed quest, published as You. */
const copyOf = (basedOnQuestId: string) => ({
  title: "Copy",
  description: "A copy",
  category: "food" as const,
  scheduledAt: null,
  cap: null,
  budget: "flexible" as const,
  durationText: "3 hrs",
  whatsappUrl: null,
  visibility: "public" as const,
  basedOnQuestId,
  stops: [
    { stopId: "stop-tejuosho-market", estTimeText: "1 hr" },
    { stopId: "stop-amala-shitta", estTimeText: "1 hr" },
  ],
});

function renderQuest(id: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui: ReactNode = (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <QuestDetailScreen id={id} />
      </ToastProvider>
    </QueryClientProvider>
  );
  return render(ui);
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const findButton = (name: string | RegExp) => screen.findByRole("button", { name });
const toast = () => screen.getAllByRole("status").map((s) => s.textContent).join(" ");
const dialog = () => screen.getByRole("dialog");

function grantGps() {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: (ok: (p: { coords: typeof COORDS }) => void) => ok({ coords: COORDS }) },
  });
}

async function checkInAt(n: number) {
  fireEvent.click(await findButton(new RegExp(`^Stop ${n}:`)));
  fireEvent.click(within(dialog()).getByRole("button", { name: "Check in here" }));
}

beforeEach(() => {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  grantGps();
  signInForTests();
});

afterEach(() => {
  cleanup();
  signOutForTests();
  vi.restoreAllMocks();
});

describe("footerAction", () => {
  const base = async (id = "q-food") => holder.api.getQuest(id);
  const label = (quest: QuestDetail) => footerAction(quest).label;

  it("offers Join quest on a scheduled quest and Start quest on a self-paced one", async () => {
    expect(label(await base("q-food"))).toBe("Join quest");
    expect(footerAction(await base("q-food")).note).toBe("Finish all 4 stops to earn 400 XP");
    expect(label(await base("q-photo"))).toBe("Start quest");
  });

  it("offers the waitlist when the quest is full, self-paced or not", async () => {
    const quest = await base();
    expect(label({ ...quest, playerCount: 6 })).toBe("Join waitlist");
    expect(label({ ...quest, scheduledAt: null, playerCount: 6 })).toBe("Join waitlist");
  });

  it("shows a ghost Leave once joined, or Leave waitlist when waitlisted", async () => {
    const quest = await base();
    expect(footerAction({ ...quest, myStatus: "joined" })).toMatchObject({
      label: "Leave quest",
      ghost: true,
      note: "You’re in. The meetup spot is shared the day before.",
    });
    expect(footerAction({ ...quest, myStatus: "waitlist" })).toMatchObject({
      label: "Leave waitlist",
      ghost: true,
    });
  });

  it("waits on unverified check-ins once every stop is in", async () => {
    const quest = await base();
    const myCheckIns = quest.stops.map((s, i) => ({ stopId: s.stop.id, verified: i > 0 }));
    expect(footerAction({ ...quest, myStatus: "joined", myCheckIns }).note).toBe(
      "Waiting for an admin to confirm 1 check-in.",
    );
  });

  it("offers Invite friends to the creator", async () => {
    const quest = await base();
    expect(footerAction({ ...quest, isCreator: true, myStatus: "joined" })).toMatchObject({
      label: "Invite friends",
      ghost: false,
      note: "You built this quest. 3 players so far.",
    });
  });
});

describe("footerAction once a quest has ended", () => {
  const NOW = new Date(2026, 9, 10, 15, 0);
  const yesterday = new Date(2026, 9, 9, 10, 0).toISOString();

  it("offers Run it back on a quest whose date has passed, to anyone", async () => {
    const quest = await holder.api.getQuest("q-food");
    for (const view of [
      { ...quest, scheduledAt: yesterday },
      { ...quest, scheduledAt: yesterday, myStatus: "joined" as const },
      { ...quest, scheduledAt: yesterday, isCreator: true, myStatus: "joined" as const },
    ]) {
      expect(footerAction(view, NOW)).toMatchObject({
        kind: "run-it-back",
        label: "Run it back",
        ghost: false,
        note: "This quest has ended. Run it back with a new date.",
      });
    }
  });

  it("offers Run it back once a self-paced quest is completed, and not before", async () => {
    const quest = await holder.api.getQuest("q-photo");
    expect(footerAction({ ...quest, myStatus: "joined" }, NOW).label).toBe("Leave quest");
    expect(
      footerAction({ ...quest, myStatus: "joined", myCompletedAt: yesterday }, NOW),
    ).toMatchObject({
      kind: "run-it-back",
      note: "You finished this quest. Run it again with a new date.",
    });
  });
});

describe("footerAction for an invite-only quest", () => {
  it("offers its creator Share invite link", async () => {
    const quest = await holder.api.getQuest("q-squad");
    expect(footerAction(quest)).toMatchObject({
      kind: "invite",
      label: "Share invite link",
      note: "Only people with the link can find it. 1 player so far.",
    });
  });

  it("offers everyone else the usual Join", async () => {
    const quest = await holder.api.getQuest("q-squad");
    expect(footerAction({ ...quest, isCreator: false, myStatus: "none" }).label).toBe("Join quest");
  });
});

describe("directionsUrl", () => {
  it("points Google Maps at the stop", () => {
    expect(directionsUrl({ lat: 6.5, lng: 3.37 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=6.5,3.37",
    );
  });
});

describe("QuestDetailScreen", () => {
  it("shows a skeleton, then the hero, stats, date and players", async () => {
    renderQuest("q-food");
    expect(screen.getByText("Loading quest").getAttribute("role")).toBe("status");

    expect(await screen.findByRole("heading", { level: 1, name: "The Lagos food run" })).toBeTruthy();
    expect(screen.getByText(/@chidera_eats$/)).toBeTruthy();
    expect(screen.getByText("4 places")).toBeTruthy();
    expect(screen.getByText("3 of 6 players · 2 started")).toBeTruthy();
    expect(screen.getByText("₦15k–₦30k")).toBeTruthy();
    expect(screen.queryByText("Invite only")).toBeNull();
    expect(within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText(/stops checked in/)).toBeNull();
  });

  it("says Self-paced on an unscheduled quest", async () => {
    renderQuest("q-photo");
    expect(await screen.findByText("Self-paced, play it any day")).toBeTruthy();
    expect(screen.getByText("14 players joined · 2 started")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem")).toHaveLength(5);
  });

  it("links the creator to Edit while nobody else has joined, and nobody else", async () => {
    const mine = renderQuest("q-mine");
    const edit = await screen.findByRole("link", { name: "Edit quest" });
    expect(edit.getAttribute("href")).toBe("/quests/q-mine/edit");
    mine.unmount();

    renderQuest("q-food");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("link", { name: "Edit quest" })).toBeNull();
  });

  it("shows not-found with a way back for a bad id", async () => {
    renderQuest("q-nope");
    expect(await screen.findByRole("heading", { name: "Quest not found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Discover" }).getAttribute("href")).toBe("/discover");
  });

  it("joins: You marker, toast, progress and the WhatsApp link", async () => {
    renderQuest("q-food");
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();

    fireEvent.click(await findButton("Join quest"));

    expect(await findButton("Leave quest")).toBeTruthy();
    expect(toast()).toContain("Joined! See you");
    // "You" is also in the players list; the map's bubble is the bobbing one.
    expect(screen.getAllByText("You").some((el) => el.closest(".animate-bob"))).toBe(true);
    expect(screen.getByText("0/4 stops checked in")).toBeTruthy();
    const whatsapp = await screen.findByRole("link", { name: /WhatsApp/ });
    expect(whatsapp.getAttribute("href")).toBe("https://chat.whatsapp.com/side-quest-demo");
    expect(whatsapp.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("lets a joined player begin from the map Start node", async () => {
    await holder.api.joinQuest("q-food");
    renderQuest("q-food");

    fireEvent.click(await screen.findByRole("button", { name: "Start" }));
    expect(await screen.findByRole("heading", { name: "Start the quest" })).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Begin" }));

    await waitFor(async () =>
      expect((await holder.api.getQuest("q-food")).myStartedAt).not.toBeNull(),
    );
    await waitFor(() => expect(toast()).toMatch(/You.?re off/));

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("heading", { name: "You’re on the road" })).toBeTruthy();
  });

  it("fires confetti again when opening Quest complete after finishing", async () => {
    const { confetti: confettiMock } = await import("@/components/candy/confetti");
    await holder.api.joinQuest("q-food");
    mutateDb((db) => {
      const mine = db.questPlayers.find((p) => p.questId === "q-food" && p.userId === "u-you");
      if (mine) mine.completedAt = new Date().toISOString();
    });
    renderQuest("q-food");

    fireEvent.click(await screen.findByRole("button", { name: /Finish: earn/ }));
    expect(await screen.findByRole("heading", { name: "Quest complete" })).toBeTruthy();
    expect(confettiMock).toHaveBeenCalled();
  });

  it("leaves, and the quest saves both ways", async () => {
    await holder.api.joinQuest("q-food");
    renderQuest("q-food");

    fireEvent.click(await findButton("Leave quest"));

    expect(await findButton("Join quest")).toBeTruthy();
    expect(toast()).toContain("You left The Lagos food run");
    await waitFor(async () => expect((await holder.api.getQuest("q-food")).myStatus).toBe("none"));
  });

  it("joins the waitlist on a full quest, without confetti or the You marker", async () => {
    renderQuest("q-date");
    expect(await screen.findByText("4 of 4 players · 2 started")).toBeTruthy();

    fireEvent.click(await findButton("Join waitlist"));

    expect(await findButton("Leave waitlist")).toBeTruthy();
    expect(toast()).toContain("You’re on the waitlist");
    expect(screen.queryAllByText("You").some((el) => el.closest(".animate-bob"))).toBe(false);
    await waitFor(async () => expect((await holder.api.getQuest("q-date")).myStatus).toBe("waitlist"));
  });

  it("shows the partner perk on a partner stop", async () => {
    renderQuest("q-food");
    fireEvent.click(await findButton(/^Stop 1:/));
    expect(within(dialog()).getByText(/Partner perk: Free zobo with any meal/)).toBeTruthy();

    fireEvent.click(within(dialog()).getByRole("button", { name: "Back to the map" }));
    fireEvent.click(button(/^Stop 2:/));
    expect(within(dialog()).queryByText(/Partner perk/)).toBeNull();
  });

  it("offers the creator Invite friends, which opens the share sheet", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    try {
      renderQuest("q-mine");
      expect(await screen.findByText("You", { selector: "b" })).toBeTruthy();
      expect(screen.getByText("You built this quest. 1 player so far.")).toBeTruthy();

      fireEvent.click(button("Invite friends"));

      await waitFor(() =>
        expect(share).toHaveBeenCalledWith({
          title: "Mainland snack crawl",
          url: `${window.location.origin}/quests/q-mine`,
        }),
      );
    } finally {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    }
  });

  it("tags an invite-only quest, and copies its link where there's no share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    try {
      renderQuest("q-squad");
      expect(await screen.findByRole("heading", { level: 1, name: "Birthday beach squad" })).toBeTruthy();
      expect(screen.getByText("Invite only")).toBeTruthy();

      fireEvent.click(button("Share invite link"));

      await waitFor(() => expect(toast()).toContain("Link copied"));
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/quests/q-squad`);
    } finally {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    }
  });

  it("credits the original when the copy's creator is someone else", async () => {
    const copy = await holder.api.createQuest(copyOf("q-food"));
    renderQuest(copy.id);
    await screen.findByRole("heading", { level: 1, name: "Copy" });
    const credit = await screen.findByText(/^Based on/);
    expect(credit.textContent).toBe("Based on The Lagos food run by @chidera_eats");
  });

  it("shows no credit on a copy of your own quest, or once the original is gone", async () => {
    const own = await holder.api.createQuest(copyOf("q-mine"));
    const fromFood = await holder.api.createQuest(copyOf("q-food"));
    mutateDb((db) => {
      db.quests = db.quests.filter((q) => q.id !== "q-food");
    });
    for (const id of [own.id, fromFood.id]) {
      renderQuest(id);
      await screen.findByRole("heading", { level: 1, name: "Copy" });
      // Let any origin lookup settle before checking.
      await waitFor(() => expect(screen.queryByText("Loading quest")).toBeNull());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByText(/^Based on/)).toBeNull();
      cleanup();
    }
  });

  it("shows a stop's details with directions, and asks non-players to join first", async () => {
    renderQuest("q-food");
    fireEvent.click(await findButton(/^Stop 1:/));

    const sheet = dialog();
    expect(within(sheet).getByRole("heading", { name: "Tejuosho Market" })).toBeTruthy();
    expect(within(sheet).getByText("Stop 1 of 4, Yaba, 45 min")).toBeTruthy();
    const directions = within(sheet).getByRole("link", { name: /Directions/ });
    expect(directions.getAttribute("href")).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    expect(directions.getAttribute("target")).toBe("_blank");
    expect(within(sheet).getByText("Join the quest to check in here.")).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: "Check in here" })).toBeNull();
  });

  it("says when check-in opens on a quest that isn't live yet", async () => {
    await holder.api.joinQuest("q-beach");
    renderQuest("q-beach");
    fireEvent.click(await findButton(/^Stop 1:/));
    expect(within(dialog()).getByText(/^Check-in opens on \w{3} \d{1,2} \w{3}$/)).toBeTruthy();
    expect(within(dialog()).queryByRole("button", { name: "Check in here" })).toBeNull();
  });

  it("checks in by GPS: the node turns done, +20 XP, progress moves", async () => {
    await holder.api.joinQuest("q-food");
    renderQuest("q-food");

    await checkInAt(1);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast()).toContain("+20 XP");
    expect(button(/^Stop 1:/).getAttribute("aria-label")).toMatch(/, done$/);
    expect(screen.getByText("1/4 stops checked in")).toBeTruthy();
  });

  it("offers Check in anyway when location is refused, and saves it unverified", async () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_: unknown, fail: (e: object) => void) =>
          fail({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
      },
    });
    await holder.api.joinQuest("q-food");
    renderQuest("q-food");

    await checkInAt(1);
    expect(within(dialog()).getByText("Location is turned off")).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Check in anyway" }));

    await waitFor(() => expect(toast()).toContain("Saved. An admin will confirm it."));
    // Unverified gets the amber hourglass, not the green check.
    const node = button(/^Stop 1:/);
    expect(node.getAttribute("aria-label")).toMatch(/, waiting for admin$/);
    expect(node.textContent).toContain("⏳");
    expect(node.textContent).not.toContain("✓");
    expect(screen.getByText("0/4 stops checked in · ⏳ 1 waiting for admin")).toBeTruthy();
    fireEvent.click(node);
    expect(within(dialog()).getByText("⏳ Waiting for admin to confirm your check-in")).toBeTruthy();
  });

  it("offers Check in anyway when the API rejects a GPS check-in", async () => {
    await holder.api.joinQuest("q-food");
    const realCheckIn = holder.api.checkIn.bind(holder.api);
    vi.spyOn(holder.api, "checkIn").mockImplementation(async (questId, input) => {
      if (input.unverified !== true) {
        throw new ApiError("VALIDATION", "Couldn't check in here. Try again.");
      }
      return realCheckIn(questId, input);
    });
    renderQuest("q-food");

    await checkInAt(1);
    const sheet = await waitFor(() => {
      const d = dialog();
      expect(within(d).getByText("Couldn’t check in")).toBeTruthy();
      return d;
    });
    expect(within(sheet).getByText("Couldn't check in here. Try again.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Check in anyway" }));

    await waitFor(() => expect(toast()).toContain("Saved. An admin will confirm it."));
    expect(button(/^Stop 1:/).getAttribute("aria-label")).toMatch(/, waiting for admin$/);
  });

  it("holds the trophy back while a check-in is unverified", async () => {
    await holder.api.joinQuest("q-food");
    await holder.api.checkIn("q-food", {
      stopId: "stop-tejuosho-market",
      lat: null,
      lng: null,
      accuracy: null,
      unverified: true,
    });
    renderQuest("q-food");

    for (const n of [2, 3, 4]) {
      await checkInAt(n);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }

    expect(screen.getByText("3/4 stops checked in · ⏳ 1 waiting for admin")).toBeTruthy();
    expect(button(/^Stop 1:/).getAttribute("aria-label")).toMatch(/, waiting for admin$/);
    expect(button(/^Stop 2:/).getAttribute("aria-label")).toMatch(/, done$/);
    expect(screen.getByText("Waiting for an admin to confirm 1 check-in.")).toBeTruthy();
  });

  it("opens the trophy sheet when the last stop is verified", async () => {
    await holder.api.joinQuest("q-food");
    renderQuest("q-food");

    for (const n of [1, 2, 3]) {
      await checkInAt(n);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
    await checkInAt(4);

    const sheet = await screen.findByRole("dialog", { name: "Quest complete" });
    expect(within(sheet).getByText("+400 XP earned")).toBeTruthy();
    expect(within(sheet).getByRole("link", { name: "Find your next quest" }).getAttribute("href")).toBe(
      "/discover",
    );
    expect(toast()).toContain("+420 XP");
  });
});
