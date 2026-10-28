import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { resetMockDb } from "@/lib/api/mock/db";
import { BottomNav } from "../BottomNav";
import { PlayerHeader } from "../PlayerHeader";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient, path: "/discover" }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  usePathname: () => holder.path,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.path = "/discover";
});

afterEach(cleanup);

describe("PlayerHeader", () => {
  it("shows the level, XP progress and QP from /me", async () => {
    renderWithQuery(<PlayerHeader />);
    await screen.findByText("Explorer, level 3");
    expect(screen.getByText("1,280 / 1,500 XP")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("71");
    expect(screen.getByText("⭐ 340 QP")).toBeTruthy();
  });

  it("links admins to /admin", async () => {
    setRole("admin");
    renderWithQuery(<PlayerHeader />);
    const link = await screen.findByRole("link", { name: /Admin/ });
    expect(link.getAttribute("href")).toBe("/admin");
  });

  it("never shows players the Admin link", async () => {
    setRole("player");
    renderWithQuery(<PlayerHeader />);
    await screen.findByText("Explorer, level 3");
    expect(screen.queryByRole("link", { name: /Admin/ })).toBeNull();
  });
});

describe("BottomNav", () => {
  it("links the four tabs and marks the current one", async () => {
    holder.path = "/map";
    renderWithQuery(<BottomNav />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/discover", "/map", "/create", "/mine"]);
    expect(screen.getByRole("link", { name: /Quest map/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: /Discover/ }).getAttribute("aria-current")).toBeNull();
  });

  it("badges My quests with the joined count, hidden at zero", async () => {
    await holder.api.joinQuest("q-food");
    await holder.api.joinQuest("q-art");
    renderWithQuery(<BottomNav />);
    const mine = screen.getByRole("link", { name: /My quests/ });
    await screen.findByText("2");
    expect(mine.textContent).toContain("2 joined");

    cleanup();
    resetMockDb();
    renderWithQuery(
      <>
        <PlayerHeader />
        <BottomNav />
      </>,
    );
    // Both read /me; once the header shows it, the nav has it too. The seed's
    // Lekki sunset loop is joined but ended (it's in Past), so it isn't counted.
    await screen.findByText("Explorer, level 3");
    expect(screen.getByRole("link", { name: /My quests/ }).textContent).toBe("🎒My quests");
  });
});
