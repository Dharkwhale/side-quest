import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { resetMockDb } from "@/lib/api/mock/db";
import { AdminShell } from "../AdminShell";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  path: "/admin",
  replace: vi.fn() as (href: string) => void,
  logout: vi.fn(async () => undefined),
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  usePathname: () => holder.path,
  useRouter: () => ({ replace: holder.replace, push: vi.fn() }),
}));
vi.mock("@/lib/auth/api", () => ({
  logout: () => holder.logout(),
}));

function renderShell(ui: ReactNode = <p>Page</p>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (node: ReactNode) => (
    <QueryClientProvider client={client}>
      <AdminShell>{node}</AdminShell>
    </QueryClientProvider>
  );
  const result = render(tree(ui));
  return { ...result, rerenderShell: () => result.rerender(tree(ui)) };
}

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
  holder.path = "/admin";
  holder.replace = vi.fn();
  holder.logout = vi.fn(async () => undefined);
});

afterEach(cleanup);

describe("AdminShell", () => {
  it("links every section, marks the current one and badges the pending count", async () => {
    holder.path = "/admin/stops";
    renderShell();
    const nav = screen.getByRole("navigation", { name: "Admin" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/admin",
      "/admin/stops",
      "/admin/areas",
      "/admin/regions",
      "/admin/quests",
      "/admin/check-ins",
      "/discover",
    ]);
    expect(within(nav).getByRole("link", { name: "Stops" }).getAttribute("aria-current")).toBe("page");
    const pending = (await holder.api.getSuggestions()).length;
    expect(pending).toBeGreaterThan(0);
    await within(nav).findByText(`${pending}`);
    expect(within(nav).getByRole("link", { name: /Review queue/ }).textContent).toContain("pending");
  });

  it("shows the page title in the top bar", () => {
    holder.path = "/admin/check-ins";
    renderShell();
    expect(screen.getByRole("banner").textContent).toContain("Check-ins");
  });

  it("signs out from the sidebar and returns to admin sign-in", async () => {
    renderShell();
    const nav = screen.getByRole("navigation", { name: "Admin" });
    fireEvent.click(within(nav).getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(holder.logout).toHaveBeenCalled());
    expect(holder.replace).toHaveBeenCalledWith("/admin/sign-in");
  });

  it("offers Sign out in the mobile top bar", () => {
    renderShell();
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("opens the menu drawer, closes it on Esc and returns focus", () => {
    renderShell();
    const toggle = screen.getByRole("button", { name: "Open menu" });
    toggle.focus();
    fireEvent.click(toggle);
    const drawer = screen.getByRole("dialog", { name: "Admin menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(drawer.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("closes the drawer from the close button and when a link is followed", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = screen.getByRole("dialog", { name: "Admin menu" });
    fireEvent.click(within(drawer).getByRole("link", { name: "Quests" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the drawer when the route changes some other way", () => {
    const { rerenderShell } = renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    holder.path = "/admin/quests";
    rerenderShell();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
