import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import type { QuestListItem } from "@/lib/api/types";
import { DiscoverFeed, parseCategory } from "../DiscoverFeed";
import { QuestCard } from "../QuestCard";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient, search: "" }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(holder.search),
}));

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const titles = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const chip = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.search = "";
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("parseCategory", () => {
  it("accepts category keys only", () => {
    expect(parseCategory("beach")).toBe("beach");
    expect(parseCategory(null)).toBeNull();
    expect(parseCategory("toString")).toBeNull();
    expect(parseCategory("<script>")).toBeNull();
  });
});

describe("DiscoverFeed", () => {
  it("shows skeletons, then the 10 listed seed quests soonest first and self-paced last", async () => {
    renderWithQuery(<DiscoverFeed />);
    expect(screen.getByRole("status").textContent).toBe("Loading quests");
    await screen.findByText("The Lagos food run");
    expect(titles()).toEqual([
      "The Lagos food run",
      "Art & culture day",
      "Island on ₦5k",
      "Danfo roulette",
      "Date night, sorted",
      "Island hopping",
      "Into the green",
      "Golden hour walk",
      "Mainland snack crawl",
      "Lekki sunset loop",
    ]);
    expect(chip("✨ All").getAttribute("aria-pressed")).toBe("true");
  });

  it("filters from ?category= so a refresh keeps the filter", async () => {
    holder.search = "category=beach";
    renderWithQuery(<DiscoverFeed />);
    await screen.findByText("Island hopping");
    expect(titles()).toEqual(["Island hopping", "Lekki sunset loop"]);
    expect(chip("🏖️ Beach").getAttribute("aria-pressed")).toBe("true");
    expect(chip("✨ All").getAttribute("aria-pressed")).toBe("false");
  });

  it("treats an unknown category as All", async () => {
    holder.search = "category=nope";
    renderWithQuery(<DiscoverFeed />);
    await screen.findByText("Golden hour walk");
    expect(titles()).toHaveLength(10);
    expect(chip("✨ All").getAttribute("aria-pressed")).toBe("true");
  });

  it("writes the chosen filter to the URL as a new history entry", async () => {
    const push = vi.spyOn(window.history, "pushState").mockImplementation(() => {});
    renderWithQuery(<DiscoverFeed />);
    fireEvent.click(chip("🏖️ Beach"));
    expect(push).toHaveBeenLastCalledWith(null, "", "?category=beach");
    fireEvent.click(chip("✨ All"));
    expect(push).toHaveBeenLastCalledWith(null, "", window.location.pathname);
  });

  it("shows the empty state with a Create link", async () => {
    vi.spyOn(holder.api, "getQuests").mockResolvedValue([]);
    holder.search = "category=food";
    renderWithQuery(<DiscoverFeed />);
    await screen.findByText("No quests here yet");
    expect(screen.getByRole("link", { name: "Create a quest" }).getAttribute("href")).toBe("/create");
  });

  it("shows an error card whose Retry refetches", async () => {
    const real = holder.api.getQuests.bind(holder.api);
    vi.spyOn(holder.api, "getQuests")
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(real);
    renderWithQuery(<DiscoverFeed />);
    const alert = await screen.findByRole("alert");
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(titles()).toHaveLength(10));
  });
});

describe("QuestCard", () => {
  async function seedQuest(id: string): Promise<QuestListItem> {
    const quests = await holder.api.getQuests();
    return quests.find((q) => q.id === id)!;
  }

  it("shows players as joined/cap, the date, the creator and a View quest link", async () => {
    const quest = await seedQuest("q-food");
    render(<QuestCard quest={quest} />);
    expect(screen.getByText("3/6 players")).toBeTruthy();
    // The short budget label; the Create select keeps the full one.
    expect(screen.getByText("₦15k–₦30k")).toBeTruthy();
    expect(screen.getByText("Yaba → Surulere → Ikoyi → Victoria Island")).toBeTruthy();
    expect(screen.getByText("Chidera")).toBeTruthy();
    expect(screen.queryByText("✓ Joined")).toBeNull();
    const link = screen.getByRole("link", { name: "View quest: The Lagos food run" });
    expect(link.getAttribute("href")).toBe("/quests/q-food");
  });

  it("shows 'N played' and 'Self-paced, any day' for a quest without cap or date", async () => {
    const quest = await seedQuest("q-photo");
    render(<QuestCard quest={quest} />);
    expect(screen.getByText("14 played")).toBeTruthy();
    expect(screen.getByText(/Self-paced, any day/)).toBeTruthy();
  });

  it("marks joined quests and the player's own quests", async () => {
    const quest = await seedQuest("q-food");
    const { rerender } = render(<QuestCard quest={{ ...quest, myStatus: "joined" }} />);
    expect(screen.getByText("✓ Joined")).toBeTruthy();
    rerender(<QuestCard quest={{ ...quest, isCreator: true, myStatus: "joined" }} />);
    expect(screen.getByText("★ Your quest")).toBeTruthy();
    expect(screen.queryByText("✓ Joined")).toBeNull();
    expect(screen.getByText("You")).toBeTruthy();
  });
});
