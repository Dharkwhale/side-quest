import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/candy/Toast";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter, setMockRole } from "@/lib/api/mock/adapter";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { signInForTests, signOutForTests } from "@/lib/auth/testSession";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { CreateScreen, PUBLISHED_MESSAGE } from "../CreateScreen";
import { DELETED_MESSAGE, EditQuestScreen, UPDATED_MESSAGE } from "../EditQuestScreen";
import { runItBackDraft } from "../runItBack";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  push: (() => {}) as (href: string) => void,
  replace: (() => {}) as (href: string) => void,
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: holder.push, replace: holder.replace, back: vi.fn() }),
}));
vi.mock("@/components/candy/confetti", () => ({ confetti: vi.fn() }));

function renderWithProviders(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const draft = () => useCreateDraft.getState();
const toast = () => screen.getAllByRole("status").map((s) => s.textContent).join(" ");
/** A picker tile; its name starts with the stop name (route buttons start "Move" / "Remove"). */
const tile = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const publishButton = () => screen.getByRole("button", { name: "Publish quest" });
const publicOption = () => screen.getByRole("button", { name: "Public — shows on Discover" });
const invite = () => screen.getByRole("button", { name: "Invite only — only people with the link" });
const routeItems = () =>
  within(screen.getByRole("region", { name: "Your route" }))
    .queryAllByRole("listitem")
    .map((li) => li.textContent);

async function pick(...names: string[]) {
  await screen.findByRole("button", { name: /^Tejuosho Market/ });
  for (const name of names) fireEvent.click(tile(name));
}

beforeEach(() => {
  localStorage.clear();
  resetMockDb();
  setMockRole("player");
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.push = vi.fn();
  holder.replace = vi.fn();
  draft().reset();
  signInForTests();
});

afterEach(() => {
  cleanup();
  signOutForTests();
  vi.restoreAllMocks();
});

describe("CreateScreen", () => {
  it("starts empty, with Publish disabled and the stops hint", async () => {
    renderWithProviders(<CreateScreen />);
    await screen.findByRole("button", { name: /^Tejuosho Market/ });
    expect(screen.getByText("Tap stops below to add them. A quest needs 2 to 6 stops.")).toBeTruthy();
    expect(publishButton()).toHaveProperty("disabled", true);
    expect(screen.getByText("Add at least 2 stops to publish.")).toBeTruthy();
  });

  it("adds stops in order, numbers their tiles, and tapping again removes one", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta", "Jaekel House");

    expect(draft().stopIds).toEqual(["stop-tejuosho-market", "stop-amala-shitta", "stop-jaekel-house"]);
    const items = routeItems();
    expect(items).toHaveLength(3);
    expect(items[0]).toContain("1. Tejuosho MarketYaba");
    expect(items[1]).toContain("2. Amala ShittaSurulere");
    expect(items[2]).toContain("3. Jaekel HouseEbute Metta");
    expect(tile("Amala Shitta").getAttribute("aria-pressed")).toBe("true");
    expect(tile("Amala Shitta").textContent).toContain(", stop 2");

    fireEvent.click(tile("Amala Shitta"));
    expect(draft().stopIds).toEqual(["stop-tejuosho-market", "stop-jaekel-house"]);
    expect(tile("Amala Shitta").getAttribute("aria-pressed")).toBe("false");
  });

  it("moves a stop up and removes one from the route list", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta", "Jaekel House");

    expect(screen.queryByRole("button", { name: "Move Tejuosho Market earlier" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Move Jaekel House earlier" }));
    expect(draft().stopIds).toEqual(["stop-tejuosho-market", "stop-jaekel-house", "stop-amala-shitta"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove Tejuosho Market" }));
    expect(draft().stopIds).toEqual(["stop-jaekel-house", "stop-amala-shitta"]);
  });

  it("disables the unpicked tiles once 6 stops are picked", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta", "Jaekel House", "Freedom Park", "Nike Art Gallery", "Tarkwa Bay");

    expect(draft().stopIds).toHaveLength(6);
    expect(tile("Bogobiri House")).toHaveProperty("disabled", true);
    // A picked tile stays enabled, so it can still be removed.
    expect(tile("Freedom Park")).toHaveProperty("disabled", false);
  });

  it("searches by name, area or category, and says when nothing matches", async () => {
    renderWithProviders(<CreateScreen />);
    await screen.findByRole("button", { name: /^Tejuosho Market/ });
    const search = screen.getByLabelText("Search the map");

    fireEvent.change(search, { target: { value: "surulere" } });
    expect(screen.getByRole("button", { name: /^Amala Shitta/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Tejuosho Market/ })).toBeNull();

    fireEvent.change(search, { target: { value: "beach" } });
    expect(screen.getByRole("button", { name: /^Tarkwa Bay/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Amala Shitta/ })).toBeNull();

    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByText(/No stop matches “zzz”/)).toBeTruthy();
  });

  it("filters pick-stops by region and category chips", async () => {
    renderWithProviders(<CreateScreen />);
    await screen.findByRole("button", { name: /^Tejuosho Market/ });

    const regions = within(screen.getByRole("group", { name: "Filter by region" }));
    fireEvent.click(regions.getByRole("button", { name: /Lekki and beyond/ }));
    expect(screen.getByRole("button", { name: /^Nike Art Gallery/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Tejuosho Market/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Mainland/ })).toBeNull();

    fireEvent.click(regions.getByRole("button", { name: "✨ All" }));
    expect(await screen.findByRole("button", { name: /^Tejuosho Market/ })).toBeTruthy();

    const categories = within(screen.getByRole("group", { name: "Filter by category" }));
    fireEvent.click(categories.getByRole("button", { name: /Beach/ }));
    expect(screen.getByRole("button", { name: /^Tarkwa Bay/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Tejuosho Market/ })).toBeNull();

    fireEvent.click(categories.getByRole("button", { name: /Food/ }));
    fireEvent.click(regions.getByRole("button", { name: /Lekki and beyond/ }));
    expect(screen.getByText(/No stop matches/)).toBeTruthy();
  });

  it("asks for a name once there are 2 stops, then says it's ready", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta", "Jaekel House");
    expect(screen.getByText("Give your quest a name.")).toBeTruthy();
    expect(publishButton()).toHaveProperty("disabled", true);

    fireEvent.change(screen.getByLabelText("Quest name"), { target: { value: "Snack run" } });
    await screen.findByText("Ready: 3 stops, level 3.");
    expect(publishButton()).toHaveProperty("disabled", false);
  });

  it("saves every field to the draft, and prefills from a saved draft", async () => {
    const first = renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market");
    fireEvent.change(screen.getByLabelText("Quest name"), { target: { value: "Half done" } });
    const questType = () =>
      within(screen.getByRole("group", { name: "Type" }));
    fireEvent.click(questType().getByRole("button", { name: "🏖️ Beach" }));
    fireEvent.click(screen.getByLabelText("Self-paced, anyone can play it any day"));
    fireEvent.change(screen.getByLabelText("Max players"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Budget per person"), { target: { value: "free" } });
    fireEvent.click(invite());
    await waitFor(() =>
      expect(draft()).toMatchObject({
        title: "Half done",
        category: "beach",
        selfPaced: true,
        cap: 12,
        budget: "free",
        visibility: "invite_only",
      }),
    );
    first.unmount();

    renderWithProviders(<CreateScreen />);
    await screen.findByRole("button", { name: /^Tejuosho Market/ });
    expect(screen.getByLabelText("Quest name")).toHaveProperty("value", "Half done");
    expect(questType().getByRole("button", { name: "🏖️ Beach" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByLabelText("Self-paced, anyone can play it any day")).toHaveProperty("checked", true);
    expect(screen.getByLabelText("Date and time")).toHaveProperty("disabled", true);
    expect(screen.getByLabelText("Max players")).toHaveProperty("value", "12");
    expect(screen.getByLabelText("Budget per person")).toHaveProperty("value", "free");
    expect(invite().getAttribute("aria-pressed")).toBe("true");
    expect(routeItems()).toHaveLength(1);
  });

  it("starts Public, Flexible and at 6 max players, with the hint on the input", async () => {
    renderWithProviders(<CreateScreen />);
    await screen.findByRole("button", { name: /^Tejuosho Market/ });
    expect(publicOption().getAttribute("aria-pressed")).toBe("true");
    expect(invite().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByLabelText("Budget per person")).toHaveProperty("value", "flexible");
    const cap = screen.getByLabelText("Max players");
    expect(cap).toHaveProperty("value", "6");
    const hint = screen.getByText("How many people can join, including you");
    expect(cap.getAttribute("aria-describedby")).toContain(hint.id);
    expect(
      within(screen.getByLabelText("Budget per person"))
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Free", "Under ₦5,000", "₦5,000–₦15,000", "₦15,000–₦30,000", "Over ₦30,000", "Flexible"]);
  });

  it("offers dates from the next quarter hour", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 10, 14, 7, 30));
    try {
      renderWithProviders(<CreateScreen />);
      await screen.findByRole("button", { name: /^Tejuosho Market/ });
      expect(screen.getByLabelText("Date and time").getAttribute("min")).toBe("2026-10-10T14:15");
    } finally {
      vi.useRealTimers();
    }
  });

  it("needs a date for a scheduled quest", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta");
    fireEvent.change(screen.getByLabelText("Quest name"), { target: { value: "Snack run" } });
    fireEvent.click(publishButton());
    expect(await screen.findByText("Pick a date and time, or make it self-paced")).toBeTruthy();
    expect(holder.push).not.toHaveBeenCalled();
  });

  it("publishes a 3-stop quest, clears the draft and opens the quest", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta", "Jaekel House");
    fireEvent.change(screen.getByLabelText("Quest name"), { target: { value: "Snack run" } });
    fireEvent.change(screen.getByLabelText("Date and time"), { target: { value: "2099-01-02T18:30" } });
    fireEvent.change(screen.getByLabelText("WhatsApp group link (optional)"), {
      target: { value: "https://chat.whatsapp.com/Snack123" },
    });
    fireEvent.change(screen.getByLabelText("Budget per person"), { target: { value: "under_5k" } });
    fireEvent.click(invite());
    fireEvent.click(publishButton());

    await waitFor(() => expect(holder.push).toHaveBeenCalledTimes(1));
    const href = vi.mocked(holder.push).mock.calls[0][0];
    const quest = await holder.api.getQuest(href.replace("/quests/", ""));
    expect(quest).toMatchObject({
      title: "Snack run",
      level: 3,
      cap: 6,
      scheduledAt: new Date(2099, 0, 2, 18, 30).toISOString(),
      budget: "under_5k",
      visibility: "invite_only",
      durationText: "Flexible",
      description: "A 3-stop food quest across Lagos.",
      whatsappUrl: "https://chat.whatsapp.com/Snack123",
      myStatus: "joined",
    });
    expect(quest.stops.map((s) => s.stop.name)).toEqual(["Tejuosho Market", "Amala Shitta", "Jaekel House"]);
    expect((await holder.api.getQuests()).map((q) => q.id)).not.toContain(quest.id);
    expect(draft().stopIds).toEqual([]);
    expect(draft().title).toBe("");
    expect(toast()).toContain(PUBLISHED_MESSAGE);

    const me = await holder.api.getMe();
    expect(me.createdQuests[0].id).toBe(quest.id);
  });

  it("publishes a Run it back copy with its tips and origin, without the archived stop", async () => {
    mutateDb((db) => {
      db.stops.find((s) => s.id === "stop-amala-shitta")!.status = "archived";
    });
    draft().fill(runItBackDraft(await holder.api.getQuest("q-mine")));
    renderWithProviders(<CreateScreen />);

    expect(await screen.findByText("1 stop is no longer available")).toBeTruthy();
    await waitFor(() => expect(routeItems()).toHaveLength(2));
    expect(screen.getByLabelText("Quest name")).toHaveProperty("value", "Mainland snack crawl");
    expect(screen.getByLabelText("Date and time")).toHaveProperty("value", "");
    expect(screen.getByLabelText("WhatsApp group link (optional)")).toHaveProperty("value", "");
    expect(screen.getByText("Ready: 2 stops, level 2.")).toBeTruthy();

    fireEvent.click(publishButton());
    await waitFor(() => expect(holder.push).toHaveBeenCalledTimes(1));
    const id = vi.mocked(holder.push).mock.calls[0][0].replace("/quests/", "");
    expect(id).not.toBe("q-mine");
    const copy = await holder.api.getQuest(id);
    expect(copy.basedOnQuestId).toBe("q-mine");
    expect(copy.stops.map((s) => [s.stop.name, s.estTimeText, s.tip])).toEqual([
      ["Tejuosho Market", "45 min", "Grab puff-puff to share while you walk the stalls."],
      ["Jaekel House", "45 min", "Walk off the food on the old railway grounds."],
    ]);
    // Publishing clears the copy's extras with the rest of the draft.
    expect(draft()).toMatchObject({ basedOnQuestId: null, routeStops: [], droppedStops: 0 });
  });

  it("shows the API's message when publishing fails validation", async () => {
    renderWithProviders(<CreateScreen />);
    await pick("Tejuosho Market", "Amala Shitta");
    fireEvent.change(screen.getByLabelText("Quest name"), { target: { value: "Snack run" } });
    fireEvent.click(screen.getByLabelText("Self-paced, anyone can play it any day"));
    vi.spyOn(holder.api, "createQuest").mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(publishButton());
    expect(await screen.findByText("Couldn’t publish your quest. Try again.")).toBeTruthy();
    expect(draft().stopIds).toHaveLength(2);
  });
});

describe("EditQuestScreen", () => {
  it("prefills invite only and can switch the quest to Public", async () => {
    renderWithProviders(<EditQuestScreen id="q-squad" />);
    await screen.findByLabelText("Quest name");
    await waitFor(() => expect(invite().getAttribute("aria-pressed")).toBe("true"));
    expect(screen.getByLabelText("Budget per person")).toHaveProperty("value", "15k_30k");
    expect(screen.getByLabelText("Max players")).toHaveProperty("value", "8");

    fireEvent.click(publicOption());
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/quests/q-squad"));
    expect((await holder.api.getQuest("q-squad")).visibility).toBe("public");
  });

  it("prefills the creator's quest and saves changes to the route and details", async () => {
    renderWithProviders(<EditQuestScreen id="q-mine" />);
    const name = await screen.findByLabelText("Quest name");
    expect(name).toHaveProperty("value", "Mainland snack crawl");
    expect(screen.getByLabelText("Self-paced, anyone can play it any day")).toHaveProperty("checked", true);
    await waitFor(() => expect(routeItems()).toHaveLength(3));

    fireEvent.change(name, { target: { value: "Snack crawl, take two" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove Jaekel House" }));
    fireEvent.click(screen.getByRole("button", { name: "Move Amala Shitta earlier" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/quests/q-mine"));
    const quest = await holder.api.getQuest("q-mine");
    expect(quest.title).toBe("Snack crawl, take two");
    expect(quest.level).toBe(2);
    // Kept stops keep their own time and quest tip.
    expect(quest.stops.map((s) => [s.stop.name, s.estTimeText, s.tip])).toEqual([
      ["Amala Shitta", "1 hr", "One wrap of amala each, then move on."],
      ["Tejuosho Market", "45 min", "Grab puff-puff to share while you walk the stalls."],
    ]);
    expect(toast()).toContain(UPDATED_MESSAGE);
  });

  it("deletes the quest only after confirming", async () => {
    renderWithProviders(<EditQuestScreen id="q-mine" />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete quest" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this quest?" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await expect(holder.api.getQuest("q-mine")).resolves.toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Delete quest" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Yes, delete it" }));
    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/mine"));
    await expect(holder.api.getQuest("q-mine")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(toast()).toContain(DELETED_MESSAGE);
  });

  it("locks someone else's quest", async () => {
    renderWithProviders(<EditQuestScreen id="q-food" />);
    expect(await screen.findByText("This quest can’t be edited")).toBeTruthy();
    expect(screen.getByText("Only the player who built it can edit it.")).toBeTruthy();
    expect(screen.queryByLabelText("Quest name")).toBeNull();
  });

  it("locks the creator's quest once someone else has joined", async () => {
    const quest = await holder.api.getQuest("q-mine");
    vi.spyOn(holder.api, "getQuest").mockResolvedValue({ ...quest, canEdit: false });
    renderWithProviders(<EditQuestScreen id="q-mine" />);
    expect(await screen.findByText("Someone has joined, so the route and details are locked.")).toBeTruthy();
  });

  it("says when the quest doesn't exist", async () => {
    renderWithProviders(<EditQuestScreen id="q-nope" />);
    expect(await screen.findByText("Quest not found")).toBeTruthy();
  });
});
