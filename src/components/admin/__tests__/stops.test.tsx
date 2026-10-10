import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { StopsScreen, matchesStop } from "../StopsScreen";
import { renderAdmin } from "./render";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

function row(name: string) {
  return screen.getByRole("rowheader", { name: new RegExp(name) }).closest("tr") as HTMLElement;
}

async function stop(name: string) {
  return (await holder.api.getAdminStops()).find((s) => s.name === name);
}

describe("matchesStop", () => {
  it("matches the name or area, ignoring case", () => {
    const s = { name: "Nike Art Gallery", areaName: "Lekki" };
    expect(matchesStop(s, "")).toBe(true);
    expect(matchesStop(s, " nike ")).toBe(true);
    expect(matchesStop(s, "LEKKI")).toBe(true);
    expect(matchesStop(s, "yaba")).toBe(false);
  });
});

describe("StopsScreen", () => {
  it("lists every stop with area, category, credit, partner and status", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    const nike = row("Nike Art Gallery");
    expect(nike.textContent).toContain("Lekki");
    expect(nike.textContent).toContain("Art & culture");
    expect(nike.textContent).toContain("10% off prints");
    expect(nike.textContent).toContain("Live");
    expect(within(nike).getByRole("button", { name: "Partner: Nike Art Gallery" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("filters by search, with a no-match state", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    const search = screen.getByLabelText("Search stops");
    fireEvent.change(search, { target: { value: "nike" } });
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByText("No stops match “zzz”")).toBeTruthy();
  });

  it("shows the empty state", async () => {
    mutateDb((db) => {
      db.stops = [];
    });
    renderAdmin(<StopsScreen />);
    await screen.findByText("No stops yet");
  });

  it("archives and restores a stop", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    fireEvent.click(screen.getByRole("button", { name: "Archive Nike Art Gallery" }));
    await screen.findByText("Nike Art Gallery archived");
    expect((await stop("Nike Art Gallery"))?.status).toBe("archived");
    expect((await holder.api.getStops()).some((s) => s.name === "Nike Art Gallery")).toBe(false);

    fireEvent.click(await screen.findByRole("button", { name: "Restore Nike Art Gallery" }));
    await screen.findByText("Nike Art Gallery is live again");
    expect((await stop("Nike Art Gallery"))?.status).toBe("live");
  });

  it("makes a stop a partner with a perk, and back", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Freedom Park/ });
    const toggle = within(row("Freedom Park")).getByRole("button", { name: /Partner: Freedom Park/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);

    const perk = screen.getByLabelText("Partner perk for Freedom Park");
    fireEvent.click(screen.getByRole("button", { name: "Save partner" }));
    expect(screen.getByText("Add the partner perk")).toBeTruthy();

    fireEvent.change(perk, { target: { value: "Free entry on Sundays" } });
    fireEvent.click(screen.getByRole("button", { name: "Save partner" }));
    await screen.findByText("Freedom Park is now a partner");
    expect(await stop("Freedom Park")).toMatchObject({ isPartner: true, partnerPerk: "Free entry on Sundays" });
    await waitFor(() => expect(screen.queryByLabelText("Partner perk for Freedom Park")).toBeNull());

    fireEvent.click(within(row("Freedom Park")).getByRole("button", { name: /Partner: Freedom Park/ }));
    await screen.findByText("Freedom Park is no longer a partner");
    expect(await stop("Freedom Park")).toMatchObject({ isPartner: false, partnerPerk: null });
  });

  it("edits a stop in the editor", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    fireEvent.click(screen.getByRole("button", { name: "Edit Nike Art Gallery" }));
    const editor = screen.getByRole("dialog", { name: "Edit stop" });
    expect((within(editor).getByLabelText("Partner perk") as HTMLInputElement).value).toBe("10% off prints");
    fireEvent.change(within(editor).getByLabelText("Tip"), { target: { value: "Go up to the fourth floor." } });
    fireEvent.click(within(editor).getByRole("button", { name: "Save stop" }));
    await screen.findByText("Saved Nike Art Gallery");
    expect((await stop("Nike Art Gallery"))?.tip).toBe("Go up to the fourth floor.");
  });

  it("adds a new stop from an empty editor", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    fireEvent.click(screen.getByRole("button", { name: "+ New stop" }));
    const editor = screen.getByRole("dialog", { name: "New stop" });
    const field = (label: string) => within(editor).getByLabelText(label);
    expect((field("Name") as HTMLInputElement).value).toBe("");
    fireEvent.change(field("Name"), { target: { value: "Jazzhole" } });
    fireEvent.change(field("Area"), { target: { value: "ikoyi" } });
    fireEvent.change(field("Category"), { target: { value: "art" } });
    fireEvent.change(field("Tip"), { target: { value: "Records and coffee." } });
    fireEvent.change(field("Latitude"), { target: { value: "6.45" } });
    fireEvent.change(field("Longitude"), { target: { value: "3.43" } });
    fireEvent.click(within(editor).getByRole("button", { name: "Save stop" }));
    await screen.findByText("Jazzhole added to the map");
    expect(await stop("Jazzhole")).toMatchObject({ areaId: "ikoyi", category: "art", status: "live", discoveredBy: null });
  });

  it("shows a duplicate name on the name field", async () => {
    renderAdmin(<StopsScreen />);
    await screen.findByRole("rowheader", { name: /Nike Art Gallery/ });
    fireEvent.click(screen.getByRole("button", { name: "Edit Freedom Park" }));
    const editor = screen.getByRole("dialog", { name: "Edit stop" });
    const nike = await stop("Nike Art Gallery");
    fireEvent.change(within(editor).getByLabelText("Area"), { target: { value: nike?.areaId } });
    fireEvent.change(within(editor).getByLabelText("Name"), { target: { value: "nike art gallery" } });
    fireEvent.click(within(editor).getByRole("button", { name: "Save stop" }));
    await within(editor).findByText("Nike Art Gallery is already a stop in this area");
  });
});
