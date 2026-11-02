import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { resetMockDb } from "@/lib/api/mock/db";
import { RegionsScreen } from "../RegionsScreen";
import { renderAdmin } from "./render";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

describe("RegionsScreen", () => {
  it("lists regions with city and counts", async () => {
    renderAdmin(<RegionsScreen />);
    await screen.findByRole("rowheader", { name: /Mainland/ });
    const mainland = screen.getByRole("rowheader", { name: /Mainland/ }).closest("tr")!;
    expect(mainland.textContent).toContain("Lagos");
    expect(
      (within(mainland).getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("filters by search", async () => {
    renderAdmin(<RegionsScreen />);
    await screen.findByRole("rowheader", { name: /Mainland/ });
    fireEvent.change(screen.getByLabelText("Search regions"), { target: { value: "ibadan" } });
    expect(screen.getByRole("rowheader", { name: /Ibadan North/ })).toBeTruthy();
    expect(screen.queryByRole("rowheader", { name: /Mainland/ })).toBeNull();
  });

  it("creates, edits and deletes an empty region", async () => {
    renderAdmin(<RegionsScreen />);
    await screen.findByRole("rowheader", { name: /Mainland/ });
    fireEvent.click(screen.getByRole("button", { name: "+ New region" }));
    const createDialog = await screen.findByRole("dialog");
    fireEvent.change(within(createDialog).getByLabelText("Name"), {
      target: { value: "Ibadan South" },
    });
    fireEvent.change(within(createDialog).getByLabelText("Icon"), { target: { value: "🌴" } });
    fireEvent.change(within(createDialog).getByLabelText("City"), {
      target: { value: "Ibadan" },
    });
    fireEvent.click(within(createDialog).getByRole("button", { name: "Add region" }));
    await screen.findByText("Ibadan South added");
    expect(screen.getByRole("rowheader", { name: /Ibadan South/ })).toBeTruthy();

    const row = screen.getByRole("rowheader", { name: /Ibadan South/ }).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));
    const editDialog = await screen.findByRole("dialog");
    fireEvent.change(within(editDialog).getByLabelText("Name"), {
      target: { value: "Ibadan South East" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save region" }));
    await screen.findByText("Saved Ibadan South East");
    await waitFor(() =>
      expect(screen.getByRole("rowheader", { name: /Ibadan South East/ })).toBeTruthy(),
    );

    const edited = screen.getByRole("rowheader", { name: /Ibadan South East/ }).closest("tr")!;
    fireEvent.click(within(edited).getByRole("button", { name: "Delete" }));
    await screen.findByText("Deleted Ibadan South East");
    expect(screen.queryByRole("rowheader", { name: /Ibadan South East/ })).toBeNull();
  });
});
