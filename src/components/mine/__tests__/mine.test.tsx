import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter, setMockRole } from "@/lib/api/mock/adapter";
import { clearMockQuests, mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { MyQuestsScreen } from "../MyQuestsScreen";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  push: (() => {}) as (href: string) => void,
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: holder.push }) }));

function renderMine() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MyQuestsScreen />
    </QueryClientProvider>,
  );
}

/** The section under a heading, by its h2 text. */
async function section(title: string) {
  await screen.findByRole("heading", { level: 2, name: "Joined" });
  const heading = screen.getByRole("heading", { level: 2, name: title });
  return within(heading.closest("section")!);
}

/** The card for one quest, by its title. */
async function card(title: string) {
  const heading = await screen.findByRole("heading", { level: 2, name: title });
  return within(heading.closest("article")!);
}

const at = (stopId: string) => ({ stopId, lat: 6.5, lng: 3.37, accuracy: 10 });
const MINE_STOPS = ["stop-tejuosho-market", "stop-amala-shitta", "stop-jaekel-house"];

beforeEach(() => {
  localStorage.clear();
  resetMockDb();
  setMockRole("player");
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.push = vi.fn();
  useCreateDraft.getState().reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MyQuestsScreen", () => {
  it("shows your quest with its progress, and the Joined empty state", async () => {
    renderMine();
    expect(screen.getByText("Loading quests")).toBeTruthy();

    const created = await section("Created by you");
    expect(created.getByRole("heading", { name: "Mainland snack crawl" })).toBeTruthy();
    expect(created.getByRole("heading", { name: "Birthday beach squad" })).toBeTruthy();
    expect((await card("Mainland snack crawl")).getByText("0/3 stops")).toBeTruthy();
    expect((await card("Mainland snack crawl")).queryByText("Invite only")).toBeNull();
    expect((await card("Birthday beach squad")).getByText("Invite only")).toBeTruthy();

    const joined = await section("Joined");
    expect(joined.getByText("Nothing joined yet")).toBeTruthy();
    expect(joined.getByRole("link", { name: "Browse quests" }).getAttribute("href")).toBe("/discover");
  });

  it("counts verified check-ins only", async () => {
    await holder.api.checkIn("q-mine", at(MINE_STOPS[0]));
    await holder.api.checkIn("q-mine", { ...at(MINE_STOPS[1]), lat: null, lng: null, accuracy: null, unverified: true });
    renderMine();
    // The unverified one waits for an admin, so it doesn't count yet.
    expect(await screen.findByText("1/3 stops")).toBeTruthy();
  });

  it("shows Completed once every stop is verified", async () => {
    for (const stopId of MINE_STOPS) await holder.api.checkIn("q-mine", at(stopId));
    renderMine();
    // Finishing a self-paced quest ends it, so it moves to Past.
    const past = await section("Past");
    expect(past.getByRole("heading", { name: "Mainland snack crawl" })).toBeTruthy();
    expect((await section("Created by you")).queryByRole("heading", { name: "Mainland snack crawl" })).toBeNull();
    const mine = await card("Mainland snack crawl");
    expect(mine.getByText("✓ Completed")).toBeTruthy();
    expect(mine.getByText(/^Self-paced, finished /)).toBeTruthy();
    expect(mine.queryByText(/stops$/)).toBeNull();
  });

  it("moves a quest whose date has passed to Past as Not completed", async () => {
    await holder.api.joinQuest("q-food");
    mutateDb((db) => {
      db.quests.find((q) => q.id === "q-food")!.scheduledAt = new Date(
        Date.now() - 2 * 86_400_000,
      ).toISOString();
    });
    renderMine();
    const past = await section("Past");
    expect(past.getByRole("heading", { name: "The Lagos food run" })).toBeTruthy();
    expect((await card("The Lagos food run")).getByText("Not completed")).toBeTruthy();
    expect((await section("Joined")).getByText("Nothing joined yet")).toBeTruthy();
  });

  it("lists joined quests with their progress", async () => {
    await holder.api.joinQuest("q-food");
    renderMine();
    const joined = await section("Joined");
    const quest = await holder.api.getQuest("q-food");
    expect(joined.getByRole("heading", { name: quest.title })).toBeTruthy();
    expect(joined.getByText(`0/${quest.stops.length} stops`)).toBeTruthy();
  });

  it("shows every empty state with no quests", async () => {
    clearMockQuests();
    renderMine();
    const created = await section("Created by you");
    expect(created.getByText("No quests built yet")).toBeTruthy();
    expect(created.getByRole("link", { name: "Create a quest" }).getAttribute("href")).toBe("/create");
    expect((await section("Joined")).getByText("Nothing joined yet")).toBeTruthy();
    expect((await section("Past")).getByText("Quests you’ve finished will show up here.")).toBeTruthy();
  });

  it("runs a past quest back into an empty draft and opens Create", async () => {
    for (const stopId of MINE_STOPS) await holder.api.checkIn("q-mine", at(stopId));
    renderMine();
    const mine = await card("Mainland snack crawl");
    fireEvent.click(mine.getByRole("button", { name: "Run it back" }));

    expect(holder.push).toHaveBeenCalledWith("/create");
    expect(useCreateDraft.getState()).toMatchObject({
      stopIds: MINE_STOPS,
      title: "Mainland snack crawl",
      basedOnQuestId: "q-mine",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks before replacing a draft in progress", async () => {
    for (const stopId of MINE_STOPS) await holder.api.checkIn("q-mine", at(stopId));
    useCreateDraft.getState().setFields({ title: "My half-built quest" });
    renderMine();
    fireEvent.click((await card("Mainland snack crawl")).getByRole("button", { name: "Run it back" }));

    const dialog = screen.getByRole("dialog", { name: "Replace your current draft?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep my draft" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useCreateDraft.getState().title).toBe("My half-built quest");
    expect(holder.push).not.toHaveBeenCalled();

    fireEvent.click((await card("Mainland snack crawl")).getByRole("button", { name: "Run it back" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Replace your current draft?" })).getByRole("button", {
        name: "Replace",
      }),
    );
    expect(useCreateDraft.getState()).toMatchObject({ title: "Mainland snack crawl", stopIds: MINE_STOPS });
    expect(holder.push).toHaveBeenCalledWith("/create");
  });

  it("offers Retry when loading fails", async () => {
    const getMe = vi.spyOn(holder.api, "getMe").mockRejectedValueOnce(new Error("offline"));
    renderMine();
    expect(await screen.findByText("Couldn’t load your quests")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Mainland snack crawl")).toBeTruthy();
    expect(getMe).toHaveBeenCalledTimes(2);
  });
});
