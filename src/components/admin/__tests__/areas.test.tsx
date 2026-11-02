import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { resetMockDb } from "@/lib/api/mock/db";
import { AreasScreen } from "../AreasScreen";
import { renderAdmin } from "./render";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

describe("AreasScreen", () => {
  it("lists areas with region and city", async () => {
    renderAdmin(<AreasScreen />);
    await screen.findByRole("rowheader", { name: "Yaba" });
    const yaba = screen.getByRole("rowheader", { name: "Yaba" }).closest("tr")!;
    expect(yaba.textContent).toContain("Mainland");
    expect(yaba.textContent).toContain("Lagos");
  });

  it("filters by search", async () => {
    renderAdmin(<AreasScreen />);
    await screen.findByRole("rowheader", { name: "Yaba" });
    fireEvent.change(screen.getByLabelText("Search areas"), { target: { value: "bodija" } });
    expect(screen.getByRole("rowheader", { name: "Bodija" })).toBeTruthy();
    expect(screen.queryByRole("rowheader", { name: "Yaba" })).toBeNull();
  });

  it("creates an area", async () => {
    renderAdmin(<AreasScreen />);
    await screen.findByRole("rowheader", { name: "Yaba" });
    fireEvent.click(screen.getByRole("button", { name: "+ New area" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), { target: { value: "Jibowu" } });
    fireEvent.change(within(dialog).getByLabelText("Sort order"), { target: { value: "3" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add area" }));
    await screen.findByText("Jibowu added");
    expect(screen.getByRole("rowheader", { name: "Jibowu" })).toBeTruthy();
    const areas = await holder.api.getAdminAreas();
    expect(areas.some((a) => a.name === "Jibowu")).toBe(true);
  });

  it("edits an area", async () => {
    renderAdmin(<AreasScreen />);
    const yaba = await screen.findByRole("rowheader", { name: "Yaba" });
    fireEvent.click(within(yaba.closest("tr")!).getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Yaba Junction" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save area" }));
    await screen.findByText("Saved Yaba Junction");
    await waitFor(() => expect(screen.getByRole("rowheader", { name: "Yaba Junction" })).toBeTruthy());
  });
});
