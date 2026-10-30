import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminForbiddenScreen } from "../AdminForbiddenScreen";

const holder = vi.hoisted(() => ({
  replace: vi.fn() as (href: string) => void,
  logout: vi.fn(async () => undefined),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: holder.replace, push: vi.fn() }),
}));
vi.mock("@/lib/auth/api", () => ({
  logout: () => holder.logout(),
}));

beforeEach(() => {
  holder.replace = vi.fn();
  holder.logout = vi.fn(async () => undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminForbiddenScreen", () => {
  it("explains the denial and links back to the player app", () => {
    render(<AdminForbiddenScreen />);
    expect(screen.getByRole("heading", { name: "Access denied" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/isn’t an admin/i);
    expect(screen.getByRole("link", { name: "Back to the app" }).getAttribute("href")).toBe(
      "/discover",
    );
  });

  it("signs out and returns to admin sign-in when trying another account", async () => {
    render(<AdminForbiddenScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Try another account" }));
    await waitFor(() => expect(holder.logout).toHaveBeenCalled());
    expect(holder.replace).toHaveBeenCalledWith("/admin/sign-in");
  });
});
