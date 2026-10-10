import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { mutateDb, resetMockDb } from "@/lib/api/mock/db";
import { ApiError } from "@/lib/api/types";
import { ReviewQueue } from "../ReviewQueue";
import { renderAdmin } from "./render";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

function card(name: string) {
  return screen.getByRole("article", { name });
}

describe("ReviewQueue", () => {
  it("shows a card per pending suggestion with its details", async () => {
    renderAdmin(<ReviewQueue />);
    expect(screen.getByRole("status", { name: "Loading suggestions" })).toBeTruthy();
    await screen.findByRole("article", { name: "Jazzhole" });
    expect(screen.getAllByRole("article")).toHaveLength(4);

    const jazz = card("Jazzhole");
    expect(jazz.textContent).toContain("Ikoyi");
    expect(jazz.textContent).toContain("Art & culture");
    expect(jazz.textContent).toContain("Suggested by @tunde");
    expect(jazz.textContent).toContain("✓ Has visited");
    expect(jazz.textContent).toContain("“Record store and café.");
    expect(jazz.textContent).not.toContain("Looks like");

    expect(card("Mama put by my house").textContent).toContain("Has not visited");
  });

  it("warns when the name looks like a live stop", async () => {
    renderAdmin(<ReviewQueue />);
    const fpl = await screen.findByRole("article", { name: "Freedom Park Lagos" });
    expect(fpl.textContent).toContain("Looks like Freedom Park, already a stop in Lagos Island.");
  });

  it("shows the empty state when the queue is clear", async () => {
    mutateDb((db) => {
      db.suggestions = db.suggestions.filter((s) => s.status !== "pending");
    });
    renderAdmin(<ReviewQueue />);
    await screen.findByText("Queue is clear");
  });

  it("shows an error with Retry", async () => {
    const getSuggestions = vi
      .spyOn(holder.api, "getSuggestions")
      .mockRejectedValueOnce(new ApiError("FORBIDDEN", "Admins only"));
    renderAdmin(<ReviewQueue />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await screen.findByRole("article", { name: "Jazzhole" });
    expect(getSuggestions).toHaveBeenCalledTimes(2);
  });

  it("rejects with one of the four reasons", async () => {
    renderAdmin(<ReviewQueue />);
    await screen.findByRole("article", { name: "Jazzhole" });
    fireEvent.click(within(card("Mama put by my house")).getByRole("button", { name: "Reject" }));

    const reasons = within(card("Mama put by my house")).getByRole("group", { name: "Why reject it?" });
    expect(within(reasons).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Already a stop",
      "Not a public place",
      "Not enough info",
      "Permanently closed",
      "Cancel",
    ]);
    fireEvent.click(within(reasons).getByRole("button", { name: "Not a public place" }));

    await screen.findByText("Rejected: Not a public place");
    await waitFor(() => expect(screen.queryByRole("article", { name: "Mama put by my house" })).toBeNull());
    const me = await holder.api.getSuggestions();
    expect(me.map((s) => s.id)).not.toContain("s-mamaput");
  });

  it("cancels a reject", async () => {
    renderAdmin(<ReviewQueue />);
    await screen.findByRole("article", { name: "Jazzhole" });
    fireEvent.click(within(card("Jazzhole")).getByRole("button", { name: "Reject" }));
    fireEvent.click(within(card("Jazzhole")).getByRole("button", { name: "Cancel" }));
    expect(within(card("Jazzhole")).getByRole("button", { name: "Approve" })).toBeTruthy();
  });

  it("approves through the prefilled editor, with coordinates from a Maps link", async () => {
    renderAdmin(<ReviewQueue />);
    await screen.findByRole("article", { name: "Jazzhole" });
    fireEvent.click(within(card("Jazzhole")).getByRole("button", { name: "Approve" }));

    const editor = screen.getByRole("dialog", { name: "Approve suggestion" });
    const field = (label: string) => within(editor).getByLabelText(label) as HTMLInputElement;
    expect(field("Name").value).toBe("Jazzhole");
    expect(field("Area").value).toBe("Ikoyi");
    expect(field("Category").value).toBe("Art & culture");
    expect(field("Tip").value).toContain("Record store and café.");

    // Coordinates are required.
    fireEvent.click(within(editor).getByRole("button", { name: "Approve and add stop" }));
    await within(editor).findByText("Add the latitude");

    fireEvent.change(field("Paste Google Maps link"), {
      target: { value: "https://www.google.com/maps/place/Jazzhole/@6.4502,3.4271,17z" },
    });
    expect(field("Latitude").value).toBe("6.4502");
    expect(field("Longitude").value).toBe("3.4271");
    fireEvent.click(within(editor).getByRole("button", { name: "Icon 🎶" }));
    expect(within(editor).getByRole("button", { name: "Icon 🎶" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(editor).getByRole("button", { name: "Approve and add stop" }));

    await screen.findByText("Jazzhole is now a stop. @tunde gets 50 QP");
    expect(screen.queryByRole("dialog")).toBeNull();

    const stops = await holder.api.getStops();
    expect(stops.find((s) => s.name === "Jazzhole")).toMatchObject({
      icon: "🎶",
      lat: 6.4502,
      lng: 3.4271,
      discoveredByHandle: "tunde",
    });
  });

  it("says when a pasted link has no coordinates", async () => {
    renderAdmin(<ReviewQueue />);
    await screen.findByRole("article", { name: "Jazzhole" });
    fireEvent.click(within(card("Jazzhole")).getByRole("button", { name: "Approve" }));
    const editor = screen.getByRole("dialog", { name: "Approve suggestion" });
    fireEvent.change(within(editor).getByLabelText("Paste Google Maps link"), {
      target: { value: "https://maps.app.goo.gl/AbC" },
    });
    expect(within(editor).getByText(/No coordinates found in that link/)).toBeTruthy();
  });
});
