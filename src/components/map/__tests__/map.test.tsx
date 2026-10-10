import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/candy/Toast";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter, setMockRole } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import type { CreateSuggestionInput, StopView } from "@/lib/api/types";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { APP_NAME, REGIONS } from "@/lib/tokens";
import { stopCredit } from "../PlaceSheet";
import { QuestMapScreen } from "../QuestMapScreen";
import { LIMIT_MESSAGE, SENT_MESSAGE } from "../SuggestSheet";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  push: (() => {}) as (href: string) => void,
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: holder.push, back: vi.fn() }) }));

function renderMap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <QuestMapScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const toast = () => screen.getAllByRole("status").map((s) => s.textContent).join(" ");
const dialog = () => screen.getByRole("dialog");
const stopLabel = (s: StopView) => `${s.name}, ${s.areaName}${s.isPartner ? ", partner" : ""}`;

async function openStop(name: string) {
  fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${name},`) }));
  return dialog();
}

async function openSuggest() {
  await screen.findByRole("button", { name: /^Freedom Park,/ });
  fireEvent.click(screen.getAllByRole("button", { name: "Suggest a stop" })[0]);
  return dialog();
}

function fillSuggestion(form: HTMLElement, values: Partial<CreateSuggestionInput>) {
  const f = within(form);
  if (values.name !== undefined) {
    fireEvent.change(f.getByLabelText("Place name"), { target: { value: values.name } });
  }
  if (values.areaId !== undefined) {
    fireEvent.change(f.getByLabelText("Area"), { target: { value: values.areaId } });
  }
  if (values.reason !== undefined) {
    fireEvent.change(f.getByLabelText(`Why should it be on ${APP_NAME}?`), {
      target: { value: values.reason },
    });
  }
  fireEvent.click(f.getByRole("button", { name: "Send for review" }));
}

/** Approves a pending suggestion as an admin, then switches back to player. */
async function approve(name: string) {
  setMockRole("admin");
  const s = (await holder.api.getSuggestions()).find((x) => x.name === name)!;
  await holder.api.approveSuggestion(s.id, { lat: 6.5, lng: 3.37, icon: "🎶" });
  setMockRole("player");
}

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

describe("stopCredit", () => {
  it("credits the team, another player, or you", () => {
    expect(stopCredit({ discoveredByHandle: null })).toBe(`added by ${APP_NAME}`);
    expect(stopCredit({ discoveredByHandle: "tunde" }, "you")).toBe("discovered by @tunde");
    expect(stopCredit({ discoveredByHandle: "you" }, "you")).toBe("discovered by you");
  });
});

describe("QuestMapScreen", () => {
  it("shows a loading map, then all 27 stops under their region banners in order", async () => {
    renderMap();
    expect(toast()).toContain("Loading the map");
    await screen.findByRole("button", { name: /^Freedom Park,/ });

    const stops = await holder.api.getStops();
    expect(stops).toHaveLength(27);
    expect(screen.getByText(/^27 stops across Lagos/)).toBeTruthy();

    // Stops appear grouped by region, in region order, then area order.
    const expected = REGIONS.flatMap((region) => {
      const areas: readonly string[] = region.areas;
      return stops
        .filter((s) => s.regionId === region.id)
        .sort((a, b) => areas.indexOf(a.areaName) - areas.indexOf(b.areaName))
        .map(stopLabel);
    });
    const labels = new Set(expected);
    const rendered = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") ?? "")
      .filter((label) => labels.has(label));
    expect(rendered).toEqual(expected);

    for (const region of REGIONS) {
      const n = stops.filter((s) => s.regionId === region.id).length;
      const banner = screen.getByText(
        (_, el) =>
          el?.tagName === "DIV" &&
          el.textContent === `${region.icon} ${region.name}${n} stop${n > 1 ? "s" : ""}`,
      );
      expect(banner).toBeTruthy();
    }
  });

  it("shows an error with Retry, and recovers", async () => {
    const working = holder.api;
    holder.api = { ...working, getStops: () => Promise.reject(new Error("offline")) };
    renderMap();
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn’t load the map");
    holder.api = working;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("button", { name: /^Freedom Park,/ });
  });

  it("shows an empty state when there are no stops", async () => {
    holder.api = { ...holder.api, getStops: () => Promise.resolve([]) };
    renderMap();
    expect(await screen.findByText("No stops yet")).toBeTruthy();
  });

  it("hides Your suggestions until I have one, and counts my discoveries", async () => {
    await holder.api.createSuggestion({
      name: "Kalakuta Museum",
      areaId: "ikeja",
      category: "art",
      reason: "Fela's house, now a museum.",
      hasVisited: true,
    });
    await approve("Kalakuta Museum");
    renderMap();
    await screen.findByText(/^28 stops across Lagos.* You discovered 1\.$/);
    const card = screen.getByRole("region", { name: "Your suggestions" });
    expect(card.textContent).toContain("Kalakuta Museum");
    expect(card.textContent).toContain("Ikeja");
    expect(card.textContent).toContain("Approved, +50 QP");
  });

  it("shows a rejected suggestion with its reason", async () => {
    const mine = await holder.api.createSuggestion({
      name: "My uncle's house",
      areaId: "yaba",
      category: "random",
      reason: "Great jollof every Sunday.",
      hasVisited: true,
    });
    setMockRole("admin");
    await holder.api.rejectSuggestion(mine.id, "Not a public place");
    setMockRole("player");
    renderMap();
    const card = await screen.findByRole("region", { name: "Your suggestions" });
    expect(card.textContent).toContain("Not added");
    expect(card.textContent).toContain("Not a public place");
  });

  it("opens the suggest form from the floating + button", async () => {
    renderMap();
    await screen.findByRole("button", { name: /^Freedom Park,/ });
    const buttons = screen.getAllByRole("button", { name: "Suggest a stop" });
    fireEvent.click(buttons[buttons.length - 1]);
    expect(within(dialog()).getByRole("heading", { name: "Suggest a stop" })).toBeTruthy();
  });
});

describe("PlaceSheet", () => {
  it("shows the area, credit, tip, perk and the quests that use the stop", async () => {
    renderMap();
    const sheet = await openStop("Tejuosho Market");
    expect(sheet.textContent).toContain(`Yaba, added by ${APP_NAME}`);
    expect(sheet.textContent).toContain("Partner perk: Free zobo with any meal");
    const link = await within(sheet).findByRole("link", { name: "The Lagos food run" });
    expect(link.getAttribute("href")).toBe("/quests/q-food");
  });

  it("credits the player who suggested the stop", async () => {
    await approve("Jazzhole");
    renderMap();
    const sheet = await openStop("Jazzhole");
    expect(sheet.textContent).toContain("discovered by @tunde");
    expect(await within(sheet).findByText("Not in any quest yet. Be the first to use it.")).toBeTruthy();
  });

  it("adds the stop to the draft and opens Create, then says it's already there", async () => {
    renderMap();
    let sheet = await openStop("Tejuosho Market");
    fireEvent.click(within(sheet).getByRole("button", { name: "Use in a new quest" }));
    expect(useCreateDraft.getState().stopIds).toHaveLength(1);
    expect(holder.push).toHaveBeenCalledWith("/create");
    expect(toast()).toContain("Tejuosho Market added to your route");
    expect(screen.queryByRole("dialog")).toBeNull();

    sheet = await openStop("Tejuosho Market");
    fireEvent.click(
      within(sheet).getByRole("button", { name: "Already in your route, open Create" }),
    );
    expect(useCreateDraft.getState().stopIds).toHaveLength(1);
    expect(holder.push).toHaveBeenCalledTimes(2);
  });

  it("says the route is full at 6 stops, and still opens Create", async () => {
    ["a", "b", "c", "d", "e", "f"].forEach((id) => useCreateDraft.getState().addStop(id));
    renderMap();
    const sheet = await openStop("Freedom Park");
    fireEvent.click(within(sheet).getByRole("button", { name: "Use in a new quest" }));
    expect(toast()).toContain("Your route already has 6 stops");
    expect(useCreateDraft.getState().stopIds).toHaveLength(6);
    expect(holder.push).toHaveBeenCalledWith("/create");
  });
});

describe("SuggestSheet", () => {
  const valid = {
    name: "Kalakuta Museum",
    areaId: "ikeja",
    reason: "Fela's house, now a museum.",
  };

  it("validates on the client before sending", async () => {
    renderMap();
    const form = await openSuggest();
    fillSuggestion(form, { name: "Ab", reason: "Too short" });
    expect(await within(form).findByText("Enter the place name")).toBeTruthy();
    expect(within(form).getByText("Pick an area")).toBeTruthy();
    expect(within(form).getByText("At least 10 characters")).toBeTruthy();
    expect(within(form).getByLabelText("Place name").getAttribute("aria-invalid")).toBe("true");
  });

  it("counts the reason's characters as you type", async () => {
    renderMap();
    const form = await openSuggest();
    expect(within(form).getByText("0/140")).toBeTruthy();
    fireEvent.change(within(form).getByLabelText(`Why should it be on ${APP_NAME}?`), {
      target: { value: "Great suya" },
    });
    expect(await within(form).findByText("10/140")).toBeTruthy();
  });

  it("shows a live-stop duplicate under the name", async () => {
    renderMap();
    const form = await openSuggest();
    fillSuggestion(form, { ...valid, name: "freedom park" });
    expect(await within(form).findByText("Freedom Park is already on the map")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("shows a pending duplicate under the name", async () => {
    renderMap();
    const form = await openSuggest();
    fillSuggestion(form, { ...valid, name: "Jazz Hole" });
    expect(await within(form).findByText("Jazzhole is already in the review queue")).toBeTruthy();
  });

  it("explains the limit after 5 waiting suggestions", async () => {
    for (const letter of "abcde") {
      await holder.api.createSuggestion({
        ...valid,
        name: `Place number ${letter}`,
        category: "food",
        hasVisited: false,
      });
    }
    renderMap();
    const form = await openSuggest();
    fillSuggestion(form, valid);
    await waitFor(() =>
      expect(within(form).getAllByRole("alert").map((a) => a.textContent)).toContain(
        LIMIT_MESSAGE,
      ),
    );
  });

  it("sends a valid suggestion, closes, toasts, and lists it as waiting", async () => {
    renderMap();
    const form = await openSuggest();
    fireEvent.click(within(form).getByRole("button", { name: /Art & culture/ }));
    fireEvent.click(within(form).getByLabelText("I’ve been here in person"));
    fillSuggestion(form, valid);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast()).toContain(SENT_MESSAGE);
    const card = await screen.findByRole("region", { name: "Your suggestions" });
    expect(card.textContent).toContain("Kalakuta Museum");
    expect(card.textContent).toContain("Waiting for review");

    const me = await holder.api.getMe();
    expect(me.suggestions[0]).toMatchObject({
      name: "Kalakuta Museum",
      areaId: "ikeja",
      category: "art",
      hasVisited: true,
      status: "pending",
    });
  });
});
