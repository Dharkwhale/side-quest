import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/candy/Toast";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter, setMockRole } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import type { CreateSuggestionInput, StopView } from "@/lib/api/types";
import { signInForTests, signOutForTests } from "@/lib/auth/testSession";
import { useCreateDraft } from "@/lib/stores/createDraft";
import { APP_NAME, REGIONS } from "@/lib/tokens";
import { stopCredit } from "../PlaceSheet";
import { QuestMapScreen } from "../QuestMapScreen";
import { MySuggestions } from "../MySuggestions";
import { LIMIT_MESSAGE, SENT_MESSAGE } from "../SuggestSheet";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  push: (() => {}) as (href: string) => void,
  search: "",
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: holder.push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/map",
  useSearchParams: () => new URLSearchParams(holder.search),
}));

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

beforeEach(() => {
  localStorage.clear();
  resetMockDb();
  setMockRole("player");
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.push = vi.fn();
  holder.search = "";
  useCreateDraft.getState().reset();
  signInForTests();
});

afterEach(() => {
  cleanup();
  signOutForTests();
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
  it("shows a loading map, then all live stops under their region banners in order", async () => {
    renderMap();
    expect(toast()).toContain("Loading the map");
    await screen.findByRole("button", { name: /^Freedom Park,/ });

    const stops = await holder.api.getStops();
    expect(stops).toHaveLength(31);
    expect(
      screen.getByText(/^31 stops across Lagos & Ibadan.* You discovered 1\.$/),
    ).toBeTruthy();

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

  it("filters the map to Lagos or Ibadan by region", async () => {
    holder.search = "city=lagos";
    renderMap();
    await screen.findByRole("button", { name: /^Freedom Park,/ });
    expect(screen.getByText(/^28 stops across Lagos\b/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Bodija Market,/ })).toBeNull();
    expect(screen.queryByText(/Ibadan North/)).toBeNull();
    expect(screen.queryByText(/Old Ibadan/)).toBeNull();
    expect(screen.getByText(/Mainland/)).toBeTruthy();
    cleanup();

    holder.search = "city=ibadan";
    renderMap();
    await screen.findByRole("button", { name: /^Bodija Market,/ });
    expect(screen.getByText(/^3 stops across Ibadan\b/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Freedom Park,/ })).toBeNull();
    expect(screen.queryByText(/Mainland/)).toBeNull();
    expect(screen.getByText(/Ibadan North/)).toBeTruthy();
    expect(screen.getByText(/Old Ibadan/)).toBeTruthy();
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

  it("lists my seed suggestions newest first, with their status", async () => {
    renderMap();
    const card = await screen.findByRole("region", { name: "Your suggestions" });
    const rows = within(card).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("Tafawa Balewa Sq");
    expect(rows[0]).toContain("Lagos Island");
    expect(rows[0]).toContain("Not added");
    expect(rows[0]).toContain("Already a stop");
    expect(rows[1]).toContain("Bogobiri House");
    expect(rows[1]).toContain("Ikoyi");
    expect(rows[1]).toContain("Approved, +50 QP");
  });

  it("hides Your suggestions when I have none", () => {
    const { container } = render(<MySuggestions suggestions={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("labels my discovery on the map as found by you", async () => {
    renderMap();
    await screen.findByRole("button", { name: /^Bogobiri House,/ });
    expect(screen.getByText("Ikoyi, found by you")).toBeTruthy();
    expect(screen.getByText("Agidingbi, found by tunde")).toBeTruthy();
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
    renderMap();
    const sheet = await openStop("New Afrika Shrine");
    expect(sheet.textContent).toContain("Agidingbi, discovered by @tunde");
    expect(await within(sheet).findByRole("link", { name: "Danfo roulette" })).toBeTruthy();
  });

  it("credits you for your own discovery", async () => {
    renderMap();
    const sheet = await openStop("Bogobiri House");
    expect(sheet.textContent).toContain("Ikoyi, discovered by you");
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
